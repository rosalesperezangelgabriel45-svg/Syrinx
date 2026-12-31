import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '25mb' }));

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Lazy-safe initialization using process.env.GEMINI_API_KEY
const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/flac',
  'audio/x-flac',
]);

const normalizeAudioMimeType = (mime: string): string => {
  const cleaned = mime.split(';')[0].trim().toLowerCase();
  if (cleaned === 'audio/m4a' || cleaned === 'audio/x-m4a') return 'audio/mp4';
  if (cleaned === 'audio/x-wav' || cleaned === 'audio/wave') return 'audio/wav';
  if (cleaned === 'audio/mp3') return 'audio/mpeg';
  if (cleaned === 'audio/x-flac') return 'audio/flac';
  return cleaned;
};

const VALID_PITCH_REGEX = /^(?:[A-G](?:#|b)?[4-7]|R)$/;

const SONG_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Título de la canción o melodía.' },
    composer: { type: 'string', description: 'Compositor, artista o procedencia (ej. Tradicional).' },
    key: { type: 'string', description: 'Tonalidad musical en español (ej. Do Mayor, Sol Mayor).' },
    tempo: { type: 'integer', description: 'Tempo sugerido en BPM (entre 60 y 160).' },
    timeSignature: { type: 'string', description: 'Compás, por ejemplo 4/4, 3/4 o 2/4.' },
    difficulty: {
      type: 'string',
      enum: ['Principiante', 'Intermedio', 'Avanzado'],
      description: 'Nivel de dificultad para flauta dulce soprano.',
    },
    summary: {
      type: 'string',
      description: 'Breve consejo pedagógico en español (1 o 2 frases) para tocar esta melodía en flauta.',
    },
    notes: {
      type: 'array',
      description: 'Secuencia completa de notas musicales tocables en flauta dulce soprano (rango C5 a D7).',
      items: {
        type: 'object',
        properties: {
          pitch: {
            type: 'string',
            description: 'Nota en cifrado científico (ej. C5, D5, E5, F#5, G5, A5, Bb5, C6, D6, o R para silencio). Usa solo sostenidos (#) o Bb/Eb en el rango C5–D7.',
          },
          beats: {
            type: 'number',
            description: 'Duración en tiempos (negra = 1, blanca = 2, blanca con puntillo = 3, redonda = 4, corchea = 0.5, negra con puntillo = 1.5, semicorchea = 0.25).',
          },
          lyric: {
            type: 'string',
            description: 'Sílaba o palabra corta de referencia opcional si es una canción conocida.',
          },
          section: {
            type: 'string',
            description: 'Etiqueta opcional de sección cuando cambia (ej. Intro, Estrofa, Coro).',
          },
        },
        required: ['pitch', 'beats'],
      },
    },
  },
  required: ['title', 'composer', 'key', 'tempo', 'timeSignature', 'difficulty', 'summary', 'notes'],
};

interface RawNote {
  pitch?: unknown;
  beats?: unknown;
  lyric?: unknown;
  section?: unknown;
}

interface RawSongResponse {
  title?: unknown;
  composer?: unknown;
  key?: unknown;
  tempo?: unknown;
  timeSignature?: unknown;
  difficulty?: unknown;
  summary?: unknown;
  notes?: unknown;
}

const sanitizeSongPayload = (raw: RawSongResponse, fallbackTitle: string) => {
  const notesArray = Array.isArray(raw.notes) ? raw.notes : [];
  const sanitizedNotes = notesArray
    .map((item: RawNote) => {
      const pitchRaw = typeof item.pitch === 'string' ? item.pitch.trim() : 'R';
      const pitch = VALID_PITCH_REGEX.test(pitchRaw) ? pitchRaw : 'R';
      const beatsNum = Number(item.beats);
      const beats = Number.isFinite(beatsNum) && beatsNum > 0 && beatsNum <= 8 ? beatsNum : 1;
      const out: { pitch: string; beats: number; lyric?: string; section?: string } = { pitch, beats };
      if (typeof item.lyric === 'string' && item.lyric.trim()) {
        out.lyric = item.lyric.trim().slice(0, 24);
      }
      if (typeof item.section === 'string' && item.section.trim()) {
        out.section = item.section.trim().slice(0, 32);
      }
      return out;
    })
    .filter((n) => n.pitch !== 'R' || n.beats >= 0.25)
    .slice(0, 240);

  if (sanitizedNotes.length === 0) {
    throw new Error('No se pudieron extraer notas musicales válidas.');
  }

  const tempoNum = Number(raw.tempo);
  const tempo = Number.isFinite(tempoNum) ? Math.min(180, Math.max(50, Math.round(tempoNum))) : 100;
  const difficulty =
    raw.difficulty === 'Principiante' || raw.difficulty === 'Intermedio' || raw.difficulty === 'Avanzado'
      ? raw.difficulty
      : 'Intermedio';

  return {
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 100) : fallbackTitle,
    composer: typeof raw.composer === 'string' && raw.composer.trim() ? raw.composer.trim().slice(0, 80) : 'Arreglo para flauta',
    key: typeof raw.key === 'string' && raw.key.trim() ? raw.key.trim().slice(0, 40) : 'Do Mayor',
    tempo,
    timeSignature: typeof raw.timeSignature === 'string' && /^\d+\/\d+$/.test(raw.timeSignature.trim())
      ? raw.timeSignature.trim()
      : '4/4',
    difficulty,
    summary: typeof raw.summary === 'string' && raw.summary.trim()
      ? raw.summary.trim().slice(0, 280)
      : 'Practica primero lento y mantén una columna de aire constante.',
    notes: sanitizedNotes,
  };
};

app.post('/api/convert-song', async (req, res) => {
  try {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const level = typeof req.body?.level === 'string' ? req.body.level : 'intermedio';

    if (!query || query.length < 2) {
      res.status(400).json({ error: 'Escribe el nombre de una canción o describe una melodía.' });
      return;
    }
    if (query.length > 500) {
      res.status(400).json({ error: 'La descripción es demasiado larga (máximo 500 caracteres).' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'La clave de Gemini no está configurada en el servidor. Configúrala en Settings > Secrets.',
      });
      return;
    }

    const levelInstruction =
      level === 'basico'
        ? 'Usa una tonalidad fácil (Do Mayor, Sol Mayor o Fa Mayor) evitando sostenidos/bemoles difíciles; prioriza notas entre C5 y G6.'
        : level === 'avanzado'
          ? 'Mantén la melodía fiel con sus alteraciones (sostenidos y bemoles) y ritmo preciso dentro de C5–D7.'
          : 'Equilibra fidelidad melódica con comodidad para flauta dulce soprano (rango C5–C7).';

    const prompt = `Convierte o arregla la siguiente canción/solicitud en una partitura de notas para **flauta dulce soprano (digitación barroca, rango estricto C5 a D7)**:

Solicitud del usuario: "${query}"

Reglas estrictas:
1. Cada nota en "notes" debe usar cifrado científico exacto entre C5 y D7 (ej: C5, D5, E5, F5, F#5, G5, G#5, A5, Bb5, B5, C6, C#6, D6, Eb6, E6, F6, F#6, G6, A6, Bb6, B6, C7, D7) o "R" para silencios.
2. ${levelInstruction}
3. Incluye la melodía principal completa y reconocible (entre 24 y 96 notas) con duraciones musicales claras (0.5 corchea, 1 negra, 1.5 negra con puntillo, 2 blanca, 3 blanca con puntillo, 4 redonda).
4. Si el usuario escribió una lista de notas (ej: "do re mi fa sol"), respétalas y organízalas con ritmo coherente y título apropiado.
5. Si es una canción conocida, incluye las sílabas de la letra en "lyric" cuando ayude a seguir el ritmo, y marca las secciones ("Estrofa", "Coro") solo en la primera nota de cada sección.
6. Todo el texto descriptivo debe estar en español natural.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'Eres un profesor de música de conservatorio especializado en transcribir y arreglar melodías fieles y precisas para flauta dulce soprano. Nunca inventes notas fuera de C5–D7. Responde exclusivamente con el objeto JSON solicitado.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SONG_RESPONSE_SCHEMA,
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'No se recibió respuesta válida al generar las notas.' });
      return;
    }

    const parsed = JSON.parse(jsonText) as RawSongResponse;
    const song = sanitizeSongPayload(parsed, query.slice(0, 60));
    res.json({ song });
  } catch (err) {
    console.error('Error en /api/convert-song:', err);
    const message = err instanceof Error ? err.message : 'Error al procesar la canción.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/transcribe-audio', async (req, res) => {
  try {
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
    const mode = req.body?.mode === 'flute' ? 'flute' : 'song';
    const hint = typeof req.body?.hint === 'string' ? req.body.hint.trim().slice(0, 200) : '';

    if (!audioBase64 || audioBase64.length < 100) {
      res.status(400).json({ error: 'El archivo de audio está vacío o es inválido.' });
      return;
    }
    if (audioBase64.length > 22_000_000) {
      res.status(400).json({ error: 'El audio supera el tamaño máximo permitido (~15 MB).' });
      return;
    }

    const normalizedMime = normalizeAudioMimeType(rawMime);
    if (!ALLOWED_AUDIO_MIME_TYPES.has(rawMime.split(';')[0].trim().toLowerCase()) && !ALLOWED_AUDIO_MIME_TYPES.has(normalizedMime)) {
      res.status(400).json({
        error: 'Formato de audio no compatible. Usa MP3, WAV, M4A, OGG, FLAC o WebM.',
      });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'La clave de Gemini no está configurada en el servidor. Configúrala en Settings > Secrets.',
      });
      return;
    }

    const taskPrompt =
      mode === 'flute'
        ? `Escucha con atención esta grabación de **flauta (o melodía silbada/tarareada)** y transcribe cada nota escuchada en orden cronológico.
${hint ? `Pista del usuario: "${hint}"` : ''}
Identifica la altura exacta (ej: C5, D5, E5, F#5, G5, A5, Bb5, B5, C6, D6, etc.) y la duración relativa en tiempos respecto al pulso principal. Si una nota está fuera del rango C5–D7, transpónla por octava al rango tocable de la flauta dulce soprano (C5–D7).`
        : `Escucha con atención esta canción o fragmento musical y **transcribe la melodía principal** en notas tocables para **flauta dulce soprano (rango C5–D7)**.
${hint ? `Nombre o pista proporcionada: "${hint}"` : ''}
Si la voz o instrumento suena una octava más grave o más aguda, transpón la melodía completa para que quede cómoda en flauta dulce soprano (C5–D7). Conserva las relaciones interválicas, el ritmo y las frases principales.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'audio',
          mime_type: normalizedMime,
          data: audioBase64,
        },
        {
          type: 'text',
          text: `${taskPrompt}

Devuelve un JSON con title, composer, key, tempo, timeSignature, difficulty, summary (en español) y el arreglo notes con { pitch, beats, lyric?, section? }.`,
        },
      ],
      system_instruction:
        'Eres un oído musical absoluto y transcriptor experto para flauta dulce soprano. Analiza cuidadosamente el audio recibido y transcribe fielmente su melodía principal en cifrado científico dentro de C5–D7. Responde únicamente en el formato JSON pedido.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SONG_RESPONSE_SCHEMA,
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'No se pudo transcribir el audio.' });
      return;
    }

    const parsed = JSON.parse(jsonText) as RawSongResponse;
    const song = sanitizeSongPayload(parsed, mode === 'flute' ? 'Transcripción de flauta' : 'Melodía extraída de audio');
    res.json({ song });
  } catch (err) {
    console.error('Error en /api/transcribe-audio:', err);
    const message = err instanceof Error ? err.message : 'Error al analizar el archivo de audio.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Syrinx server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
