import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Upload,
  Copy,
  Check,
  BookmarkPlus,
  Search,
  Loader2,
  Minus,
  Plus,
  AlertCircle,
  Music2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { FluteSong, NotationMode, SongNote } from '../types/music';
import {
  fitPitchToFlute,
  formatNoteLabel,
  formatNoteShort,
  getBeatLabel,
  getBeatSymbol,
  getSuggestedSongOctaveOffset,
  transposePitch,
} from '../data/fluteNotes';
import { fluteSynth } from '../utils/fluteAudio';
import { analyzeAudioFileLocally, fileToBase64 } from '../utils/pitchDetector';
import { FluteDiagram } from './FluteDiagram';
import { SongStaff } from './MusicStaff';

interface SongConverterViewProps {
  song: FluteSong;
  onSongChange: (song: FluteSong) => void;
  repertoire: FluteSong[];
  notationMode: NotationMode;
  onNotationModeChange: (mode: NotationMode) => void;
  onSaveSong: (song: FluteSong) => void;
  isSaved: boolean;
}

export const SongConverterView: React.FC<SongConverterViewProps> = ({
  song,
  onSongChange,
  repertoire,
  notationMode,
  onNotationModeChange,
  onSaveSong,
  isSaved,
}) => {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<'basico' | 'intermedio' | 'avanzado'>('intermedio');
  const [inputMode, setInputMode] = useState<'titulo' | 'archivo'>('titulo');
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [audioMethod, setAudioMethod] = useState<'ia' | 'local'>('ia');
  const [fileHint, setFileHint] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState(song.tempo);
  const [transpose, setTranspose] = useState(0);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setBpm(song.tempo);
    setActiveIndex(0);
    setIsPlaying(false);
    setTranspose(getSuggestedSongOctaveOffset(song.notes));
    fluteSynth.stopAll();
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [song.id]);

  useEffect(() => {
    if (!isPlaying) {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    const currentNote = song.notes[activeIndex];
    if (!currentNote) {
      setIsPlaying(false);
      return;
    }

    const beatDurationMs = (60 / bpm) * 1000;
    const noteDurationMs = Math.max(120, currentNote.beats * beatDurationMs);

    if (currentNote.pitch !== 'R') {
      const shifted = transposePitch(currentNote.pitch, transpose);
      const fitted = fitPitchToFlute(shifted);
      if (fitted) {
        fluteSynth.playNote(fitted.pitch, (noteDurationMs / 1000) * 0.92);
      }
    }

    timerRef.current = window.setTimeout(() => {
      if (activeIndex < song.notes.length - 1) {
        setActiveIndex((prev) => prev + 1);
      } else {
        setIsPlaying(false);
      }
    }, noteDurationMs);

    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, activeIndex, bpm, song.notes, transpose]);

  useEffect(() => {
    return () => {
      fluteSynth.stopAll();
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const currentSongNote: SongNote | null = song.notes[activeIndex] ?? null;
  const activeFluteInfo = useMemo(() => {
    if (!currentSongNote || currentSongNote.pitch === 'R') return null;
    const shifted = transposePitch(currentSongNote.pitch, transpose);
    return fitPitchToFlute(shifted);
  }, [currentSongNote, transpose]);

  const handleSelectNote = (idx: number, playAudio = true) => {
    setActiveIndex(idx);
    if (playAudio && song.notes[idx] && song.notes[idx].pitch !== 'R') {
      const shifted = transposePitch(song.notes[idx].pitch, transpose);
      const fitted = fitPitchToFlute(shifted);
      if (fitted) fluteSynth.playNote(fitted.pitch, 0.55);
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      fluteSynth.stopAll();
    } else {
      if (activeIndex >= song.notes.length - 1) setActiveIndex(0);
      setIsPlaying(true);
    }
  };

  const handleConvertText = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (cleaned.length < 2) {
      setError('Escribe el nombre de una canción o una secuencia de notas.');
      return;
    }
    setError(null);
    setNotice(null);
    setIsPlaying(false);
    setLoading(true);
    setLoadingMsg('Creando notas para flauta…');
    try {
      const resp = await fetch('/api/convert-song', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: cleaned, level }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'No se pudo convertir la canción.');
      const newSong: FluteSong = {
        ...data.song,
        id: `ia-${Date.now()}`,
        source: 'ia',
        createdAt: new Date().toISOString(),
      };
      onSongChange(newSong);
      setNotice(`Lista: ${newSong.notes.length} notas en ${newSong.key}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error al generar las notas.');
    } finally {
      setLoading(false);
      setLoadingMsg('');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setError(null);
    setNotice(null);
    if (file) {
      if (file.size > 15 * 1024 * 1024) {
        setError('El archivo supera los 15 MB permitidos.');
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleAnalyzeFile = async () => {
    if (!selectedFile) {
      setError('Selecciona un archivo de audio primero.');
      return;
    }
    setError(null);
    setNotice(null);
    setIsPlaying(false);
    setLoading(true);

    try {
      if (audioMethod === 'local') {
        setLoadingMsg('Analizando frecuencias…');
        const notes = await analyzeAudioFileLocally(selectedFile, 108);
        if (notes.length < 3) {
          throw new Error('No se detectó una melodía clara. Prueba con transcripción inteligente.');
        }
        onSongChange({
          id: `audio-local-${Date.now()}`,
          title: selectedFile.name.replace(/\.[^.]+$/, '') || 'Audio convertido',
          composer: 'Análisis local',
          key: 'Detectada',
          tempo: 108,
          timeSignature: '4/4',
          difficulty: notes.length > 48 ? 'Avanzado' : 'Intermedio',
          summary: 'Notas extraídas directamente en tu navegador.',
          notes,
          source: 'audio',
          createdAt: new Date().toISOString(),
        });
        setNotice(`${notes.length} notas detectadas.`);
      } else {
        setLoadingMsg('Escuchando y extrayendo melodía…');
        const audioBase64 = await fileToBase64(selectedFile);
        const resp = await fetch('/api/transcribe-audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64,
            mimeType: selectedFile.type || 'audio/mpeg',
            mode: 'song',
            hint: fileHint.trim() || selectedFile.name.replace(/\.[^.]+$/, ''),
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data?.error || 'No se pudo transcribir el audio.');
        onSongChange({
          ...data.song,
          id: `audio-ia-${Date.now()}`,
          source: 'audio',
          createdAt: new Date().toISOString(),
        });
        setNotice(`${data.song.notes.length} notas listas para tocar.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al procesar el audio.');
    } finally {
      setLoading(false);
      setLoadingMsg('');
    }
  };

  const handleCopyNotes = async () => {
    const formattedLines = song.notes.map((n) => {
      if (n.pitch === 'R') return '(silencio)';
      const shifted = transposePitch(n.pitch, transpose);
      const fitted = fitPitchToFlute(shifted);
      return formatNoteLabel(fitted?.pitch ?? shifted, notationMode);
    });
    const text = `${song.title}\n${formattedLines.join('  ')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('No se pudo copiar al portapapeles.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Minimalist Top Converter Bar (no bulky banner) */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-semibold text-[#F2F4F8] leading-tight">
              De canción a flauta
            </h1>
            <p className="mt-1.5 text-sm text-[#9BA3B4]">
              Escribe una canción o sube un audio para ver las notas y cómo tocarlas.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#13161C] border border-[#232833] rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setInputMode('titulo');
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === 'titulo' ? 'bg-[#212734] text-[#F2F4F8]' : 'text-[#8B93A5] hover:text-[#F2F4F8]'
              }`}
            >
              Buscar canción
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('archivo');
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === 'archivo' ? 'bg-[#212734] text-[#F2F4F8]' : 'text-[#8B93A5] hover:text-[#F2F4F8]'
              }`}
            >
              Subir audio
            </button>
          </div>
        </div>

        <div className="bg-[#13161C] border border-[#232833] rounded-2xl p-4 sm:p-5">
          {inputMode === 'titulo' ? (
            <form onSubmit={handleConvertText} className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#6E778B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ej: La Cucaracha, Bella Ciao, Noche de Paz…"
                    className="w-full h-11 pl-10 pr-4 text-sm bg-[#0B0D11] border border-[#232833] rounded-xl text-[#F2F4F8] placeholder:text-[#6E778B] focus:border-[#4FD1C5] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#4FD1C5] hover:bg-[#6AE0D5] disabled:opacity-60 text-[#071A19] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                  {loading ? 'Convirtiendo' : 'Convertir'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-4 text-xs">
                  <span className="text-[#6E778B]">Nivel:</span>
                  {(['basico', 'intermedio', 'avanzado'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLevel(lvl)}
                      className={`transition-colors cursor-pointer ${
                        level === lvl ? 'text-[#4FD1C5] font-medium' : 'text-[#8B93A5] hover:text-[#F2F4F8]'
                      }`}
                    >
                      {lvl === 'basico' ? 'Fácil' : lvl === 'intermedio' ? 'Normal' : 'Completo'}
                    </button>
                  ))}
                </div>
                {loading && loadingMsg && (
                  <span className="text-xs text-[#4FD1C5] inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {loadingMsg}
                  </span>
                )}
                {error && !loading && (
                  <span className="text-xs text-[#F87171] inline-flex items-center gap-1.5" role="alert">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {error}
                  </span>
                )}
                {notice && !error && !loading && (
                  <span className="text-xs text-[#34D399] inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    {notice}
                  </span>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 h-11 px-4 rounded-xl border border-dashed border-[#323948] hover:border-[#4FD1C5] bg-[#0B0D11] text-sm text-[#9BA3B4] inline-flex items-center gap-2.5 truncate cursor-pointer transition-colors"
                >
                  <Upload className="w-4 h-4 text-[#4FD1C5] shrink-0" />
                  <span className="truncate">
                    {selectedFile ? selectedFile.name : 'Elegir MP3, WAV, M4A o WebM (máx. 15 MB)'}
                  </span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.flac"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <input
                  type="text"
                  value={fileHint}
                  onChange={(e) => setFileHint(e.target.value)}
                  placeholder="Título opcional"
                  className="sm:w-44 h-11 px-3.5 text-sm bg-[#0B0D11] border border-[#232833] rounded-xl text-[#F2F4F8] placeholder:text-[#6E778B] focus:border-[#4FD1C5] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAnalyzeFile}
                  disabled={loading || !selectedFile}
                  className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#4FD1C5] hover:bg-[#6AE0D5] disabled:opacity-45 text-[#071A19] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Music2 className="w-4 h-4" />}
                  {loading ? 'Analizando' : 'Extraer'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
                <div className="flex items-center gap-5 text-[#9BA3B4]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="audioMethod"
                      checked={audioMethod === 'ia'}
                      onChange={() => setAudioMethod('ia')}
                      className="accent-[#4FD1C5]"
                    />
                    <span>Con IA (canciones)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="audioMethod"
                      checked={audioMethod === 'local'}
                      onChange={() => setAudioMethod('local')}
                      className="accent-[#4FD1C5]"
                    />
                    <span>Rápido local</span>
                  </label>
                </div>
                {loading && loadingMsg && <span className="text-[#4FD1C5]">{loadingMsg}</span>}
                {error && !loading && <span className="text-[#F87171]">{error}</span>}
                {notice && !error && !loading && <span className="text-[#34D399]">{notice}</span>}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Studio Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Song score & notes */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          <div className="bg-[#13161C] border border-[#232833] rounded-2xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#1E232E] pb-5">
              <div className="min-w-0">
                <h2 className="text-2xl font-semibold text-[#F2F4F8] truncate">{song.title}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#8B93A5]">
                  <span>{song.composer}</span>
                  <span aria-hidden="true">·</span>
                  <span>{song.key}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{song.timeSignature}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{song.notes.length} notas</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyNotes}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#2A3140] hover:bg-[#1C212C] text-[#D1D7E3] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
                <button
                  type="button"
                  onClick={() => onSaveSong(song)}
                  disabled={isSaved}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#2A3140] hover:bg-[#1C212C] disabled:opacity-50 text-[#D1D7E3] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isSaved ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                  {isSaved ? 'Guardada' : 'Guardar'}
                </button>
              </div>
            </div>

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="px-4 py-2 rounded-lg bg-[#4FD1C5] hover:bg-[#6AE0D5] text-[#071A19] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isPlaying ? 'Pausar' : 'Tocar'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectNote(Math.max(0, activeIndex - 1))}
                  className="w-9 h-9 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] flex items-center justify-center text-[#C5CBD8] cursor-pointer"
                  aria-label="Anterior"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectNote(Math.min(song.notes.length - 1, activeIndex + 1))}
                  className="w-9 h-9 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] flex items-center justify-center text-[#C5CBD8] cursor-pointer"
                  aria-label="Siguiente"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    fluteSynth.stopAll();
                    setActiveIndex(0);
                  }}
                  className="w-9 h-9 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] flex items-center justify-center text-[#8B93A5] cursor-pointer"
                  aria-label="Reiniciar"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-[#0B0D11] border border-[#232833] rounded-lg">
                {(
                  [
                    { id: 'solfege', label: 'Do Re' },
                    { id: 'american', label: 'C D' },
                    { id: 'both', label: 'Ambos' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNotationModeChange(item.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      notationMode === item.id
                        ? 'bg-[#212734] text-[#F2F4F8]'
                        : 'text-[#8B93A5] hover:text-[#F2F4F8]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clean inline Tempo & Transpose */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#8B93A5]">
                  <label htmlFor="song-tempo-slider">Tempo</label>
                  <span className="font-mono tabular-nums text-[#F2F4F8]">{bpm} BPM</span>
                </div>
                <input
                  id="song-tempo-slider"
                  type="range"
                  min={50}
                  max={180}
                  step={2}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-[#8B93A5]">Tono (semitonos)</span>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTranspose((t) => Math.max(-12, t - 1))}
                    className="w-7 h-7 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] flex items-center justify-center text-[#C5CBD8] cursor-pointer"
                    aria-label="Bajar semitono"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono tabular-nums text-xs w-8 text-center text-[#F2F4F8]">
                    {transpose > 0 ? `+${transpose}` : transpose}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTranspose((t) => Math.min(12, t + 1))}
                    className="w-7 h-7 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] flex items-center justify-center text-[#C5CBD8] cursor-pointer"
                    aria-label="Subir semitono"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Staff */}
            <SongStaff
              notes={song.notes}
              timeSignature={song.timeSignature}
              activeIndex={activeIndex}
              notationMode={notationMode}
              transposeOffset={transpose}
              onSelectNote={(idx) => handleSelectNote(idx, true)}
            />

            {/* Minimal Note Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#8B93A5]">
                <span>Notas</span>
                <span className="font-mono tabular-nums">
                  {activeIndex + 1} / {song.notes.length}
                </span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                {song.notes.map((n, idx) => {
                  const isActive = idx === activeIndex;
                  const shifted = n.pitch === 'R' ? 'R' : transposePitch(n.pitch, transpose);
                  const fitted = shifted === 'R' ? null : fitPitchToFlute(shifted);
                  const displayPitch = fitted?.pitch ?? shifted;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectNote(idx, true)}
                      className={`px-2 py-2 rounded-lg border text-center transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#4FD1C5] border-[#4FD1C5] text-[#071A19]'
                          : 'bg-[#0F1218] border-[#232833] text-[#E2E8F0] hover:border-[#4FD1C5]/50'
                      }`}
                    >
                      <div className="text-sm font-semibold leading-tight truncate">
                        {formatNoteShort(displayPitch, notationMode)}
                      </div>
                      <div
                        className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                          isActive ? 'text-[#071A19]/75' : 'text-[#6E778B]'
                        }`}
                      >
                        {displayPitch === 'R' ? 'sil.' : `${getBeatSymbol(n.beats)} ${n.beats}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Minimal Repertoire Row */}
          <div className="space-y-3">
            <h3 className="text-xs font-medium text-[#8B93A5]">Canciones rápidas</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {repertoire.map((item) => {
                const selected = item.id === song.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSongChange(item)}
                    className={`text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#142B2C] border-[#4FD1C5]/60 text-[#F2F4F8]'
                        : 'bg-[#13161C] border-[#232833] text-[#D1D7E3] hover:border-[#3A4356]'
                    }`}
                  >
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    <p className="text-[11px] text-[#8B93A5] mt-0.5 truncate">{item.difficulty}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right sticky minimalist Flute Fingering */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 bg-[#13161C] border border-[#232833] rounded-2xl p-6 flex flex-col items-center">
          <div className="w-full flex items-center justify-between pb-4 border-b border-[#1E232E]">
            <div>
              <p className="text-xs text-[#6E778B]">Ahora</p>
              <p className="font-display text-3xl font-semibold text-[#F2F4F8] mt-0.5 tabular-nums">
                {activeFluteInfo ? formatNoteLabel(activeFluteInfo.pitch, notationMode) : 'Silencio'}
              </p>
              <p className="text-xs text-[#8B93A5] mt-0.5 font-mono tabular-nums">
                {activeFluteInfo
                  ? `${activeFluteInfo.frequency.toFixed(0)} Hz · ${currentSongNote ? getBeatLabel(currentSongNote.beats) : ''}`
                  : currentSongNote
                    ? `${currentSongNote.beats} tiempo${currentSongNote.beats === 1 ? '' : 's'}`
                    : '—'}
              </p>
            </div>
            {activeFluteInfo && (
              <button
                type="button"
                onClick={() => fluteSynth.playNote(activeFluteInfo.pitch, 0.85)}
                className="w-10 h-10 rounded-full bg-[#142B2C] hover:bg-[#1B3A3B] text-[#4FD1C5] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                aria-label="Escuchar nota"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="py-5">
            <FluteDiagram note={activeFluteInfo} size="md" showLabels />
          </div>

          {activeFluteInfo && (
            <p className="w-full text-xs text-[#9BA3B4] leading-relaxed border-t border-[#1E232E] pt-4 text-center">
              Soplo {activeFluteInfo.breath.toLowerCase()} · {activeFluteInfo.tip}
            </p>
          )}
        </aside>
      </section>
    </div>
  );
};
