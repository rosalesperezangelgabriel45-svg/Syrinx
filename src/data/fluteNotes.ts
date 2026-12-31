import { FluteNoteInfo, NotationMode } from '../types/music';

// Full Baroque soprano recorder fingering chart from C5 (Do5) to D7 (Re7)
export const FLUTE_NOTES: FluteNoteInfo[] = [
  {
    pitch: 'C5',
    solfege: 'Do',
    solfegeFull: 'Do5',
    american: 'C',
    octave: 5,
    midi: 72,
    frequency: 523.25,
    isAccidental: false,
    level: 2,
    breath: 'Suave',
    fingering: [1, 1, 1, 1, 1, 1, 1, 1],
    staffStep: 10, // third space in treble clef
    tip: 'Cubre todos los agujeros con la yema de los dedos y sopla muy suave para que no salte a la octava aguda.',
  },
  {
    pitch: 'C#5',
    solfege: 'Do#',
    solfegeFull: 'Do#5',
    american: 'C#',
    octave: 5,
    midi: 73,
    frequency: 554.37,
    isAccidental: true,
    level: 3,
    breath: 'Suave',
    fingering: [1, 1, 1, 1, 1, 1, 1, 0.5],
    staffStep: 10,
    accidentalSymbol: '#',
    tip: 'Igual que Do5, pero destapa solo la mitad del último agujero doble (meñique derecho).',
  },
  {
    pitch: 'D5',
    solfege: 'Re',
    solfegeFull: 'Re5',
    american: 'D',
    octave: 5,
    midi: 74,
    frequency: 587.33,
    isAccidental: false,
    level: 2,
    breath: 'Suave',
    fingering: [1, 1, 1, 1, 1, 1, 1, 0],
    staffStep: 11, // fourth line
    tip: 'Levanta únicamente el meñique derecho. Mantén el aire cálido y constante.',
  },
  {
    pitch: 'Eb5',
    solfege: 'Mi♭',
    solfegeFull: 'Mi♭5',
    american: 'E♭',
    octave: 5,
    midi: 75,
    frequency: 622.25,
    isAccidental: true,
    level: 3,
    breath: 'Suave',
    fingering: [1, 1, 1, 1, 1, 1, 0.5, 0],
    staffStep: 12,
    accidentalSymbol: 'b',
    tip: 'Equivalente a Re#5. Destapa la mitad del sexto agujero doble con el anular derecho.',
  },
  {
    pitch: 'E5',
    solfege: 'Mi',
    solfegeFull: 'Mi5',
    american: 'E',
    octave: 5,
    midi: 76,
    frequency: 659.25,
    isAccidental: false,
    level: 2,
    breath: 'Suave',
    fingering: [1, 1, 1, 1, 1, 1, 0, 0],
    staffStep: 12, // fourth space
    tip: 'Dos agujeros inferiores abiertos. Asegúrate de que el anular izquierdo selle bien el tercero.',
  },
  {
    pitch: 'F5',
    solfege: 'Fa',
    solfegeFull: 'Fa5',
    american: 'F',
    octave: 5,
    midi: 77,
    frequency: 698.46,
    isAccidental: false,
    level: 2,
    breath: 'Suave',
    fingering: [1, 1, 1, 1, 1, 0, 1, 1],
    staffStep: 13, // fifth line
    tip: 'Digitación barroca de horquilla: deja abierto el quinto agujero y cierra el sexto y séptimo.',
  },
  {
    pitch: 'F#5',
    solfege: 'Fa#',
    solfegeFull: 'Fa#5',
    american: 'F#',
    octave: 5,
    midi: 78,
    frequency: 739.99,
    isAccidental: true,
    level: 3,
    breath: 'Suave',
    fingering: [1, 1, 1, 1, 0, 1, 1, 0],
    staffStep: 13,
    accidentalSymbol: '#',
    tip: 'Muy usada en Sol Mayor: destapa el índice derecho (agujero 4) y el meñique (7).',
  },
  {
    pitch: 'G5',
    solfege: 'Sol',
    solfegeFull: 'Sol5',
    american: 'G',
    octave: 5,
    midi: 79,
    frequency: 783.99,
    isAccidental: false,
    level: 1,
    breath: 'Suave',
    fingering: [1, 1, 1, 1, 0, 0, 0, 0],
    staffStep: 14, // above fifth line
    tip: 'Primera gran nota: mano izquierda completa cerrando pulgar y los tres primeros agujeros.',
  },
  {
    pitch: 'G#5',
    solfege: 'Sol#',
    solfegeFull: 'Sol#5',
    american: 'G#',
    octave: 5,
    midi: 80,
    frequency: 830.61,
    isAccidental: true,
    level: 3,
    breath: 'Medio',
    fingering: [1, 1, 1, 0, 1, 1, 0.5, 0],
    staffStep: 14,
    accidentalSymbol: '#',
    tip: 'Equivalente a La♭5. Usa la digitación de horquilla abriendo el tercer agujero.',
  },
  {
    pitch: 'A5',
    solfege: 'La',
    solfegeFull: 'La5',
    american: 'A',
    octave: 5,
    midi: 81,
    frequency: 880.0,
    isAccidental: false,
    level: 1,
    breath: 'Suave',
    fingering: [1, 1, 1, 0, 0, 0, 0, 0],
    staffStep: 15, // first ledger line above staff
    tip: 'Pulgar, índice y dedo medio de la mano izquierda. Ideal para practicar ataques con «tu».',
  },
  {
    pitch: 'Bb5',
    solfege: 'Si♭',
    solfegeFull: 'Si♭5',
    american: 'B♭',
    octave: 5,
    midi: 82,
    frequency: 932.33,
    isAccidental: true,
    level: 3,
    breath: 'Medio',
    fingering: [1, 1, 0, 1, 1, 0, 0, 0],
    staffStep: 16,
    accidentalSymbol: 'b',
    tip: 'Equivalente a La#5. Esencial para tocar canciones en Fa Mayor y melodías tradicionales.',
  },
  {
    pitch: 'B5',
    solfege: 'Si',
    solfegeFull: 'Si5',
    american: 'B',
    octave: 5,
    midi: 83,
    frequency: 987.77,
    isAccidental: false,
    level: 1,
    breath: 'Suave',
    fingering: [1, 1, 0, 0, 0, 0, 0, 0],
    staffStep: 16,
    tip: 'La nota más sencilla para comenzar: solo pulgar trasero e índice izquierdo tapados.',
  },
  {
    pitch: 'C6',
    solfege: 'Do',
    solfegeFull: 'Do6',
    american: 'C',
    octave: 6,
    midi: 84,
    frequency: 1046.5,
    isAccidental: false,
    level: 1,
    breath: 'Medio',
    fingering: [1, 0, 1, 0, 0, 0, 0, 0],
    staffStep: 17, // 2 ledger lines
    tip: 'Pulgar trasero y dedo medio izquierdo. Usa el pulgar derecho detrás como apoyo estable.',
  },
  {
    pitch: 'C#6',
    solfege: 'Do#',
    solfegeFull: 'Do#6',
    american: 'C#',
    octave: 6,
    midi: 85,
    frequency: 1108.73,
    isAccidental: true,
    level: 3,
    breath: 'Medio',
    fingering: [0, 1, 1, 0, 0, 0, 0, 0],
    staffStep: 17,
    accidentalSymbol: '#',
    tip: 'Pulgar trasero completamente abierto; cierra solo los agujeros 1 y 2.',
  },
  {
    pitch: 'D6',
    solfege: 'Re',
    solfegeFull: 'Re6',
    american: 'D',
    octave: 6,
    midi: 86,
    frequency: 1174.66,
    isAccidental: false,
    level: 2,
    breath: 'Medio',
    fingering: [0, 0, 1, 0, 0, 0, 0, 0],
    staffStep: 18,
    tip: 'Únicamente el dedo medio izquierdo cerrado. Apoya la flauta con la barbilla y el pulgar derecho.',
  },
  {
    pitch: 'Eb6',
    solfege: 'Mi♭',
    solfegeFull: 'Mi♭6',
    american: 'E♭',
    octave: 6,
    midi: 87,
    frequency: 1244.51,
    isAccidental: true,
    level: 3,
    breath: 'Medio',
    fingering: [0, 0, 1, 1, 1, 1, 1, 0],
    staffStep: 19,
    accidentalSymbol: 'b',
    tip: 'Pulgar e índice izquierdo abiertos; dedos del 2 al 6 bien sellados.',
  },
  {
    pitch: 'E6',
    solfege: 'Mi',
    solfegeFull: 'Mi6',
    american: 'E',
    octave: 6,
    midi: 88,
    frequency: 1318.51,
    isAccidental: false,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 1, 1, 1, 1, 0, 0],
    staffStep: 19,
    tip: 'Primera nota de pulgar pinzado: deja una pequeña rendija con la uña del pulgar izquierdo.',
  },
  {
    pitch: 'F6',
    solfege: 'Fa',
    solfegeFull: 'Fa6',
    american: 'F',
    octave: 6,
    midi: 89,
    frequency: 1396.91,
    isAccidental: false,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 1, 1, 1, 0, 1, 0],
    staffStep: 20,
    tip: 'Pulgar medio tapado con aire más rápido y enfocado.',
  },
  {
    pitch: 'F#6',
    solfege: 'Fa#',
    solfegeFull: 'Fa#6',
    american: 'F#',
    octave: 6,
    midi: 90,
    frequency: 1479.98,
    isAccidental: true,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 1, 1, 0, 1, 0, 0],
    staffStep: 20,
    accidentalSymbol: '#',
    tip: 'Pulgar pinzado y solo el dedo medio de la mano derecha cerrado abajo.',
  },
  {
    pitch: 'G6',
    solfege: 'Sol',
    solfegeFull: 'Sol6',
    american: 'G',
    octave: 6,
    midi: 91,
    frequency: 1567.98,
    isAccidental: false,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 1, 1, 0, 0, 0, 0],
    staffStep: 21,
    tip: 'Igual que Sol5, pero con el pulgar trasero medio tapado y soplo firme.',
  },
  {
    pitch: 'G#6',
    solfege: 'Sol#',
    solfegeFull: 'Sol#6',
    american: 'G#',
    octave: 6,
    midi: 92,
    frequency: 1661.22,
    isAccidental: true,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 1, 0, 1, 0, 0, 0],
    staffStep: 21,
    accidentalSymbol: '#',
    tip: 'Mantén una columna de aire veloz con la abertura del pulgar mínima.',
  },
  {
    pitch: 'A6',
    solfege: 'La',
    solfegeFull: 'La6',
    american: 'A',
    octave: 6,
    midi: 93,
    frequency: 1760.0,
    isAccidental: false,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 1, 0, 0, 0, 0, 0],
    staffStep: 22,
    tip: 'Pulgar pinzado, índice y medio izquierdo. Sopla con decisión pero sin gritar el sonido.',
  },
  {
    pitch: 'Bb6',
    solfege: 'Si♭',
    solfegeFull: 'Si♭6',
    american: 'B♭',
    octave: 6,
    midi: 94,
    frequency: 1864.66,
    isAccidental: true,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 1, 0, 1, 1, 1, 0],
    staffStep: 23,
    accidentalSymbol: 'b',
    tip: 'Registro muy agudo: usa la mano derecha (4, 5 y 6) para estabilizar la afinación.',
  },
  {
    pitch: 'B6',
    solfege: 'Si',
    solfegeFull: 'Si6',
    american: 'B',
    octave: 6,
    midi: 95,
    frequency: 1975.53,
    isAccidental: false,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 1, 0, 1, 1, 0, 0],
    staffStep: 23,
    tip: 'Pulgar pinzado, agujeros 1, 2, 4 y 5 cerrados. Articúlala suave con la lengua.',
  },
  {
    pitch: 'C7',
    solfege: 'Do',
    solfegeFull: 'Do7',
    american: 'C',
    octave: 7,
    midi: 96,
    frequency: 2093.0,
    isAccidental: false,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 0, 0, 1, 1, 0, 0],
    staffStep: 24,
    tip: 'Segunda octava de Do: destapa el dedo medio izquierdo y cierra índice y medio derechos.',
  },
  {
    pitch: 'C#7',
    solfege: 'Do#',
    solfegeFull: 'Do#7',
    american: 'C#',
    octave: 7,
    midi: 97,
    frequency: 2217.46,
    isAccidental: true,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 0, 1, 1, 0, 1, 0.5],
    staffStep: 24,
    accidentalSymbol: '#',
    tip: 'Nota avanzada de afinación delicada: regula la presión del aire poco a poco.',
  },
  {
    pitch: 'D7',
    solfege: 'Re',
    solfegeFull: 'Re7',
    american: 'D',
    octave: 7,
    midi: 98,
    frequency: 2349.32,
    isAccidental: false,
    level: 3,
    breath: 'Firme',
    fingering: [0.5, 1, 0, 1, 1, 0, 1, 0],
    staffStep: 25,
    tip: 'Nota más aguda estándar de la flauta dulce soprano. Requiere precisión en el pulgar.',
  },
];

const ENHARMONIC_MAP: Record<string, string> = {
  Db: 'C#',
  'D#': 'Eb',
  Gb: 'F#',
  Ab: 'G#',
  'A#': 'Bb',
  Cb: 'B',
  Fb: 'E',
  'E#': 'F',
  'B#': 'C',
};

const NOTE_ORDER_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTE_ORDER_CANONICAL = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

const SOLFEGE_BY_LETTER: Record<string, string> = {
  C: 'Do',
  'C#': 'Do#',
  Db: 'Re♭',
  D: 'Re',
  'D#': 'Re#',
  Eb: 'Mi♭',
  E: 'Mi',
  F: 'Fa',
  'F#': 'Fa#',
  Gb: 'Sol♭',
  G: 'Sol',
  'G#': 'Sol#',
  Ab: 'La♭',
  A: 'La',
  'A#': 'La#',
  Bb: 'Si♭',
  B: 'Si',
};

export const PITCH_TO_INFO: Record<string, FluteNoteInfo> = Object.fromEntries(
  FLUTE_NOTES.map((n) => [n.pitch, n]),
);

export function normalizePitchName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'R') return 'R';
  const match = trimmed.match(/^([A-Ga-g])([#b♯♭]?)(\d)$/);
  if (!match) return 'R';
  const letter = match[1].toUpperCase();
  let acc = match[2] === '♯' ? '#' : match[2] === '♭' ? 'b' : match[2];
  let octave = Number(match[3]);
  let key = `${letter}${acc}`;
  if (key === 'Cb') octave -= 1;
  if (key === 'B#') octave += 1;
  if (ENHARMONIC_MAP[key]) {
    key = ENHARMONIC_MAP[key];
  }
  return `${key}${octave}`;
}

export function pitchToMidi(pitch: string): number {
  const norm = normalizePitchName(pitch);
  if (norm === 'R') return -1;
  const match = norm.match(/^([A-G](?:#|b)?)(\d)$/);
  if (!match) return -1;
  const [, name, octStr] = match;
  const canonicalIdx = NOTE_ORDER_CANONICAL.indexOf(name);
  const idx = canonicalIdx >= 0 ? canonicalIdx : NOTE_ORDER_SHARP.indexOf(name);
  if (idx < 0) return -1;
  return (Number(octStr) + 1) * 12 + idx;
}

export function midiToPitch(midi: number): string {
  const clamped = Math.round(midi);
  const octave = Math.floor(clamped / 12) - 1;
  const noteName = NOTE_ORDER_CANONICAL[((clamped % 12) + 12) % 12];
  return `${noteName}${octave}`;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function transposePitch(pitch: string, semitones: number): string {
  if (pitch === 'R' || semitones === 0) return pitch;
  const midi = pitchToMidi(pitch);
  if (midi < 0) return 'R';
  return midiToPitch(midi + semitones);
}

/** Shifts a note by octaves into the playable soprano recorder range (C5–D7, MIDI 72–98). */
export function fitPitchToFlute(pitch: string): FluteNoteInfo | null {
  const norm = normalizePitchName(pitch);
  if (norm === 'R') return null;
  let midi = pitchToMidi(norm);
  if (midi < 0) return null;
  while (midi < 72) midi += 12;
  while (midi > 98) midi -= 12;
  return PITCH_TO_INFO[midiToPitch(midi)] ?? null;
}

export function formatNoteLabel(pitch: string, mode: NotationMode, includeOctave = true): string {
  if (pitch === 'R') return 'Silencio';
  const norm = normalizePitchName(pitch);
  const match = norm.match(/^([A-G](?:#|b)?)(\d)$/);
  if (!match) return pitch;
  const [, name, oct] = match;
  const sol = SOLFEGE_BY_LETTER[name] ?? name;
  const ame = name.replace('b', '♭');
  const octSuffix = includeOctave ? oct : '';
  if (mode === 'solfege') return `${sol}${octSuffix}`;
  if (mode === 'american') return `${ame}${octSuffix}`;
  return `${sol}${octSuffix} · ${ame}${octSuffix}`;
}

export function formatNoteShort(pitch: string, mode: NotationMode): string {
  if (pitch === 'R') return '—';
  const norm = normalizePitchName(pitch);
  const match = norm.match(/^([A-G](?:#|b)?)(\d)$/);
  if (!match) return pitch;
  const [, name, oct] = match;
  const sol = SOLFEGE_BY_LETTER[name] ?? name;
  const ame = name.replace('b', '♭');
  const octaveMark = Number(oct) >= 6 ? '′' : '';
  if (mode === 'american') return `${ame}${oct}`;
  return `${sol}${octaveMark}`;
}

export function getBeatLabel(beats: number): string {
  if (beats >= 4) return 'Redonda';
  if (beats >= 3) return 'Blanca con puntillo';
  if (beats >= 2) return 'Blanca';
  if (beats >= 1.5) return 'Negra con puntillo';
  if (beats >= 1) return 'Negra';
  if (beats >= 0.75) return 'Corchea con puntillo';
  if (beats >= 0.5) return 'Corchea';
  return 'Semicorchea';
}

export function getBeatSymbol(beats: number): string {
  if (beats >= 4) return '𝅝';
  if (beats >= 3) return '𝅗𝅥.';
  if (beats >= 2) return '𝅗𝅥';
  if (beats >= 1.5) return '♩.';
  if (beats >= 1) return '♩';
  if (beats >= 0.5) return '♪';
  return '♬';
}

export function frequencyToNearestNote(freq: number): {
  note: FluteNoteInfo;
  exactMidi: number;
  cents: number;
  rawPitch: string;
} | null {
  if (!Number.isFinite(freq) || freq < 200 || freq > 2800) return null;
  const exactMidi = 69 + 12 * Math.log2(freq / 440);
  const roundedMidi = Math.round(exactMidi);
  const cents = Math.round((exactMidi - roundedMidi) * 100);
  const rawPitch = midiToPitch(roundedMidi);
  const fitted = fitPitchToFlute(rawPitch);
  if (!fitted) return null;
  return {
    note: fitted,
    exactMidi,
    cents,
    rawPitch,
  };
}

export function getSuggestedSongOctaveOffset(notes: { pitch: string }[]): number {
  const validMidis = notes.map((n) => pitchToMidi(n.pitch)).filter((m) => m >= 0);
  if (validMidis.length === 0) return 0;
  const outLow = validMidis.filter((m) => m < 72).length;
  const outHigh = validMidis.filter((m) => m > 98).length;
  if (outLow > validMidis.length * 0.35) return 12;
  if (outHigh > validMidis.length * 0.35) return -12;
  return 0;
}
