import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Play,
  Pause,
  Trash2,
  Undo2,
  Copy,
  Check,
  BookmarkPlus,
  ArrowUpRight,
  Upload,
  Loader2,
  AlertCircle,
  Wand2,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
} from 'lucide-react';
import { FluteNoteInfo, FluteSong, NotationMode, SongNote } from '../types/music';
import {
  fitPitchToFlute,
  formatNoteLabel,
  formatNoteShort,
  frequencyToNearestNote,
  getBeatSymbol,
} from '../data/fluteNotes';
import { fluteSynth } from '../utils/fluteAudio';
import { detectPitch, fileToBase64, quantizeDurationToBeats } from '../utils/pitchDetector';
import { FluteDiagram } from './FluteDiagram';
import { SongStaff } from './MusicStaff';

interface TranscriberViewProps {
  notationMode: NotationMode;
  onNotationModeChange: (mode: NotationMode) => void;
  onSaveSong: (song: FluteSong) => void;
  onOpenInStudio: (song: FluteSong) => void;
  autoStartSignal?: number;
}

export const TranscriberView: React.FC<TranscriberViewProps> = ({
  notationMode,
  onNotationModeChange,
  onSaveSong,
  onOpenInStudio,
  autoStartSignal = 0,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [autoTranscribe, setAutoTranscribe] = useState(true);
  const [bpm, setBpm] = useState(100);
  const [songTitle, setSongTitle] = useState('Mi melodía');

  const [detectedNote, setDetectedNote] = useState<FluteNoteInfo | null>(null);
  const [detectedFreq, setDetectedFreq] = useState<number>(0);
  const [detectedCents, setDetectedCents] = useState<number>(0);
  const [volumeLevel, setVolumeLevel] = useState<number>(0);

  const [notes, setNotes] = useState<SongNote[]>([]);
  const [playingIdx, setPlayingIdx] = useState<number>(-1);
  const [isPlayingBack, setIsPlayingBack] = useState(false);

  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [isRefining, setIsRefining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const playbackTimerRef = useRef<number | null>(null);

  const autoTranscribeRef = useRef(autoTranscribe);
  const bpmRef = useRef(bpm);
  useEffect(() => {
    autoTranscribeRef.current = autoTranscribe;
  }, [autoTranscribe]);
  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  const trackerRef = useRef<{
    candidatePitch: string | null;
    candidateStart: number;
    committedPitch: string | null;
    committedStart: number;
    lastSoundTime: number;
  }>({
    candidatePitch: null,
    candidateStart: 0,
    committedPitch: null,
    committedStart: 0,
    lastSoundTime: 0,
  });

  const commitCurrentNote = (nowMs: number) => {
    const tr = trackerRef.current;
    if (tr.committedPitch && tr.committedPitch !== 'R') {
      const durationSec = (nowMs - tr.committedStart) / 1000;
      if (durationSec >= 0.14) {
        const beats = quantizeDurationToBeats(durationSec, bpmRef.current);
        const pitchToCommit = tr.committedPitch;
        setNotes((prev) => (prev.length >= 160 ? prev : [...prev, { pitch: pitchToCommit, beats }]));
        setSavedFlag(false);
      }
    }
    tr.committedPitch = null;
    tr.committedStart = 0;
  };

  const stopListening = () => {
    const now = performance.now();
    if (autoTranscribeRef.current) commitCurrentNote(now);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setIsListening(false);
    setVolumeLevel(0);
    setDetectedFreq(0);
    setDetectedCents(0);
    trackerRef.current = {
      candidatePitch: null,
      candidateStart: 0,
      committedPitch: null,
      committedStart: 0,
      lastSoundTime: 0,
    };
  };

  const drawWaveform = (data: Float32Array, active: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    ctx.strokeStyle = active ? '#4FD1C5' : '#4A5568';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const slice = width / data.length;
    for (let i = 0; i < data.length; i++) {
      const x = i * slice;
      const y = height / 2 + data[i] * (height * 0.92);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  const startListening = async () => {
    setError(null);
    setNotice(null);
    setIsPlayingBack(false);
    fluteSynth.stopAll();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      streamRef.current = stream;

      chunksRef.current = [];
      try {
        const mimeType = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          if (chunksRef.current.length > 0) {
            setRecordedBlob(new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }));
          }
        };
        recorder.start(250);
        recorderRef.current = recorder;
      } catch {
        // Live pitch tracking works without MediaRecorder
      }

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      analyserRef.current = analyser;

      const buffer = new Float32Array(analyser.fftSize);
      setIsListening(true);

      const loop = () => {
        if (!analyserRef.current || !audioCtxRef.current) return;
        analyserRef.current.getFloatTimeDomainData(buffer);
        const result = detectPitch(buffer, audioCtxRef.current.sampleRate);
        setVolumeLevel(Math.min(1, result.rms * 7.5));
        const now = performance.now();
        const hasPitch = result.frequency > 0 && result.clarity >= 0.68;
        drawWaveform(buffer, hasPitch);

        if (hasPitch) {
          const nearest = frequencyToNearestNote(result.frequency);
          if (nearest) {
            setDetectedNote(nearest.note);
            setDetectedFreq(result.frequency);
            setDetectedCents(nearest.cents);
            const pitch = nearest.note.pitch;
            const tr = trackerRef.current;
            tr.lastSoundTime = now;

            if (autoTranscribeRef.current) {
              if (tr.committedPitch === pitch) {
                tr.candidatePitch = null;
              } else if (tr.candidatePitch === pitch) {
                if (now - tr.candidateStart >= 120) {
                  if (tr.committedPitch) commitCurrentNote(now);
                  tr.committedPitch = pitch;
                  tr.committedStart = tr.candidateStart;
                  tr.candidatePitch = null;
                }
              } else {
                tr.candidatePitch = pitch;
                tr.candidateStart = now;
              }
            }
          }
        } else {
          setDetectedFreq(0);
          setDetectedCents(0);
          const tr = trackerRef.current;
          if (autoTranscribeRef.current && tr.committedPitch && now - tr.lastSoundTime > 260) {
            commitCurrentNote(tr.lastSoundTime);
            tr.candidatePitch = null;
          }
        }

        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setError('No se pudo acceder al micrófono. Revisa los permisos del navegador.');
    }
  };

  useEffect(() => {
    if (autoStartSignal > 0 && !isListening) void startListening();
  }, [autoStartSignal]);

  useEffect(() => {
    return () => {
      stopListening();
      fluteSynth.stopAll();
      if (playbackTimerRef.current) window.clearTimeout(playbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isPlayingBack) {
      if (playbackTimerRef.current) window.clearTimeout(playbackTimerRef.current);
      return;
    }
    const n = notes[playingIdx];
    if (!n) {
      setIsPlayingBack(false);
      setPlayingIdx(-1);
      return;
    }
    const ms = Math.max(120, n.beats * (60 / bpm) * 1000);
    if (n.pitch !== 'R') fluteSynth.playNote(n.pitch, (ms / 1000) * 0.92);
    playbackTimerRef.current = window.setTimeout(() => {
      if (playingIdx < notes.length - 1) setPlayingIdx((p) => p + 1);
      else {
        setIsPlayingBack(false);
        setPlayingIdx(-1);
      }
    }, ms);
    return () => {
      if (playbackTimerRef.current) window.clearTimeout(playbackTimerRef.current);
    };
  }, [isPlayingBack, playingIdx, notes, bpm]);

  const refineWithGemini = async (audioSource: Blob, hint?: string) => {
    setError(null);
    setNotice(null);
    setIsRefining(true);
    try {
      const audioBase64 = await fileToBase64(audioSource);
      const resp = await fetch('/api/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: audioSource.type || 'audio/webm',
          mode: 'flute',
          hint: hint || songTitle.trim() || 'Grabación de flauta',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'No se pudo transcribir.');
      setNotes(data.song.notes);
      setBpm(data.song.tempo || bpm);
      setSavedFlag(false);
      setNotice(`${data.song.notes.length} notas transcritas.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al transcribir.');
    } finally {
      setIsRefining(false);
    }
  };

  const handleUploadFluteAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError('El archivo supera los 15 MB permitidos.');
      return;
    }
    setRecordedBlob(file);
    void refineWithGemini(file, file.name.replace(/\.[^.]+$/, ''));
    e.target.value = '';
  };

  const buildSongObject = (): FluteSong => ({
    id: `transcripcion-${Date.now()}`,
    title: songTitle.trim() || 'Transcripción de flauta',
    composer: 'Grabado en Syrinx',
    key: 'Detectada',
    tempo: bpm,
    timeSignature: '4/4',
    difficulty: notes.length > 36 ? 'Intermedio' : 'Principiante',
    summary: 'Transcripción capturada con el micrófono.',
    notes,
    source: 'transcripcion',
    createdAt: new Date().toISOString(),
  });

  const handleCopy = async () => {
    const text = notes
      .map((n) => (n.pitch === 'R' ? '(silencio)' : formatNoteLabel(n.pitch, notationMode)))
      .join('  ');
    try {
      await navigator.clipboard.writeText(`${songTitle.trim() || 'Transcripción'}\n\n${text}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('No se pudo copiar.');
    }
  };

  const isTuningReady = isListening && detectedFreq > 0;
  const tuningState = !isTuningReady
    ? 'esperando'
    : Math.abs(detectedCents) <= 12
      ? 'afinado'
      : detectedCents < 0
        ? 'grave'
        : 'agudo';
  const markerLeftPct = Math.max(4, Math.min(96, 50 + (detectedCents / 50) * 44));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#F2F4F8]">Transcribir flauta</h1>
          <p className="mt-1.5 text-sm text-[#9BA3B4]">
            Toca frente al micrófono para reconocer cada nota y escribirla en vivo.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
            onChange={handleUploadFluteAudio}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRefining}
            className="px-3.5 py-2 rounded-lg border border-[#2A3140] hover:bg-[#1A1E26] text-xs font-medium text-[#E2E8F0] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Subir audio
          </button>
          <button
            type="button"
            onClick={isListening ? stopListening : () => void startListening()}
            className={`px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isListening
                ? 'bg-[#EF4444] hover:bg-[#DC2626] text-white'
                : 'bg-[#4FD1C5] hover:bg-[#6AE0D5] text-[#071A19]'
            }`}
          >
            {isListening ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {isListening ? 'Detener' : 'Escuchar'}
          </button>
        </div>
      </div>

      {(error || notice || isRefining) && (
        <div className="text-xs">
          {isRefining && (
            <p className="inline-flex items-center gap-2 text-[#4FD1C5]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Refinando notas con IA…
            </p>
          )}
          {error && !isRefining && (
            <p className="inline-flex items-center gap-1.5 text-[#F87171]" role="alert">
              <AlertCircle className="w-3.5 h-3.5" />
              {error}
            </p>
          )}
          {notice && !error && !isRefining && (
            <p className="inline-flex items-center gap-1.5 text-[#34D399]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {notice}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-8 bg-[#13161C] border border-[#232833] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <p className="text-xs text-[#6E778B]">{isListening ? 'Escuchando' : 'En espera'}</p>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="font-display text-6xl font-semibold text-[#F2F4F8] tabular-nums">
                  {detectedNote && isListening ? formatNoteShort(detectedNote.pitch, notationMode) : '—'}
                </span>
                {detectedNote && isListening && (
                  <span className="text-lg text-[#4FD1C5] font-mono tabular-nums">{detectedNote.pitch}</span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-[#8B93A5] font-mono tabular-nums">
                {detectedFreq > 0 ? `${detectedFreq.toFixed(1)} Hz` : '0.0 Hz'} ·{' '}
                {isTuningReady ? `${detectedCents > 0 ? '+' : ''}${detectedCents} cents` : '0 cents'}
              </p>
            </div>

            <div className="sm:text-right">
              {tuningState === 'afinado' && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#34D399]">
                  <CheckCircle2 className="w-4 h-4" />
                  Afinado
                </span>
              )}
              {tuningState === 'grave' && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#FBBF24]">
                  <ArrowDown className="w-4 h-4" />
                  Grave
                </span>
              )}
              {tuningState === 'agudo' && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#FBBF24]">
                  <ArrowUp className="w-4 h-4" />
                  Agudo
                </span>
              )}
              {tuningState === 'esperando' && (
                <span className="text-xs text-[#6E778B]">Toca una nota sostenida</span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="relative h-2.5 rounded-full bg-[#0B0D11] border border-[#232833] overflow-hidden">
              <div className="absolute inset-y-0 left-[44%] right-[44%] bg-[#34D399]/15" />
              <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-[#34D399]" />
              {isTuningReady && (
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#0B0D11] transition-[left] duration-75"
                  style={{
                    left: `${markerLeftPct}%`,
                    backgroundColor: tuningState === 'afinado' ? '#34D399' : '#FBBF24',
                  }}
                />
              )}
            </div>
            <div className="flex justify-between text-[10px] font-mono tabular-nums text-[#6E778B]">
              <span>-50</span>
              <span>440 Hz</span>
              <span>+50</span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0B0D11] border border-[#1E232E] p-3">
            <canvas ref={canvasRef} width={640} height={88} className="w-full h-22 block" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#1E232E]">
            <label className="inline-flex items-center gap-2 text-xs text-[#D1D7E3] cursor-pointer">
              <input
                type="checkbox"
                checked={autoTranscribe}
                onChange={(e) => setAutoTranscribe(e.target.checked)}
                className="w-4 h-4 accent-[#4FD1C5]"
              />
              <span>Transcribir al tocar</span>
            </label>

            <div className="flex items-center gap-3 text-xs text-[#8B93A5]">
              <input
                type="range"
                min={60}
                max={150}
                step={5}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-24 studio-slider"
              />
              <span className="font-mono tabular-nums text-[#F2F4F8] w-14">{bpm} BPM</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-16 h-1.5 rounded-full bg-[#232833] overflow-hidden">
                <div
                  className="h-full bg-[#4FD1C5] transition-[width] duration-75"
                  style={{ width: `${Math.round(volumeLevel * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        <aside className="lg:col-span-4 bg-[#13161C] border border-[#232833] rounded-2xl p-6 flex flex-col items-center justify-between">
          <div className="w-full text-center border-b border-[#1E232E] pb-3">
            <p className="text-xs text-[#6E778B]">Digitación</p>
            <p className="text-base font-semibold text-[#F2F4F8] mt-0.5">
              {detectedNote ? formatNoteLabel(detectedNote.pitch, notationMode) : '—'}
            </p>
          </div>
          <div className="py-3">
            <FluteDiagram note={detectedNote} size="md" showLabels />
          </div>
          {recordedBlob && !isListening && (
            <button
              type="button"
              onClick={() => void refineWithGemini(recordedBlob)}
              disabled={isRefining}
              className="w-full px-3.5 py-2 rounded-lg bg-[#142B2C] hover:bg-[#1B3A3B] text-[#4FD1C5] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isRefining ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
              Refinar con IA
            </button>
          )}
        </aside>
      </div>

      {/* Transcribed Score */}
      <section className="bg-[#13161C] border border-[#232833] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E232E] pb-4">
          <div className="flex-1 min-w-0">
            <input
              type="text"
              value={songTitle}
              onChange={(e) => setSongTitle(e.target.value)}
              className="text-xl font-display font-semibold text-[#F2F4F8] bg-transparent border-b border-transparent hover:border-[#323948] focus:border-[#4FD1C5] focus:outline-none w-full max-w-sm"
            />
            <p className="text-xs text-[#6E778B] font-mono tabular-nums mt-0.5">
              {notes.length} notas · {bpm} BPM
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-[#0B0D11] border border-[#232833] rounded-lg">
              {(
                [
                  { id: 'solfege', label: 'Do Re' },
                  { id: 'american', label: 'C D' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNotationModeChange(item.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    notationMode === item.id || (item.id === 'solfege' && notationMode === 'both')
                      ? 'bg-[#212734] text-[#F2F4F8]'
                      : 'text-[#8B93A5]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={notes.length === 0}
              onClick={() => {
                if (isPlayingBack) {
                  setIsPlayingBack(false);
                  setPlayingIdx(-1);
                  fluteSynth.stopAll();
                } else {
                  setPlayingIdx(0);
                  setIsPlayingBack(true);
                }
              }}
              className="px-3.5 py-2 rounded-lg bg-[#4FD1C5] hover:bg-[#6AE0D5] disabled:opacity-40 text-[#071A19] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isPlayingBack ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlayingBack ? 'Pausar' : 'Tocar'}
            </button>

            <button
              type="button"
              disabled={notes.length === 0}
              onClick={() => setNotes((prev) => prev.slice(0, -1))}
              className="p-2 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] disabled:opacity-40 text-[#9BA3B4] cursor-pointer"
              aria-label="Deshacer"
            >
              <Undo2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={notes.length === 0}
              onClick={() => {
                setNotes([]);
                setPlayingIdx(-1);
                setIsPlayingBack(false);
                setSavedFlag(false);
              }}
              className="p-2 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] disabled:opacity-40 text-[#9BA3B4] cursor-pointer"
              aria-label="Limpiar"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {notes.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-[#8B93A5]">Toca tu flauta o sube un audio para ver tus notas aquí.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <SongStaff
              notes={notes}
              timeSignature="4/4"
              activeIndex={playingIdx}
              notationMode={notationMode}
              onSelectNote={(idx) => {
                const n = notes[idx];
                if (n && n.pitch !== 'R') {
                  const fitted = fitPitchToFlute(n.pitch);
                  if (fitted) {
                    setDetectedNote(fitted);
                    fluteSynth.playNote(fitted.pitch, 0.5);
                  }
                }
              }}
            />

            <div className="flex flex-wrap gap-2">
              {notes.map((n, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (n.pitch !== 'R') {
                      const fitted = fitPitchToFlute(n.pitch);
                      if (fitted) {
                        setDetectedNote(fitted);
                        fluteSynth.playNote(fitted.pitch, 0.5);
                      }
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    idx === playingIdx
                      ? 'bg-[#4FD1C5] border-[#4FD1C5] text-[#071A19]'
                      : 'bg-[#0B0D11] border-[#232833] text-[#E2E8F0] hover:border-[#4FD1C5]/50'
                  }`}
                >
                  <span>{formatNoteShort(n.pitch, notationMode)}</span>
                  <span className={`font-mono text-[10px] ${idx === playingIdx ? 'text-[#071A19]/75' : 'text-[#6E778B]'}`}>
                    {getBeatSymbol(n.beats)}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[#1E232E]">
              <button
                type="button"
                onClick={handleCopy}
                className="px-3.5 py-2 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] text-xs font-medium text-[#D1D7E3] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveSong(buildSongObject());
                  setSavedFlag(true);
                }}
                disabled={savedFlag}
                className="px-3.5 py-2 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] disabled:opacity-50 text-xs font-medium text-[#D1D7E3] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savedFlag ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                {savedFlag ? 'Guardada' : 'Guardar'}
              </button>
              <button
                type="button"
                onClick={() => onOpenInStudio(buildSongObject())}
                className="px-3.5 py-2 rounded-lg bg-[#142B2C] hover:bg-[#1B3A3B] text-xs font-semibold text-[#4FD1C5] inline-flex items-center gap-1.5 cursor-pointer"
              >
                Abrir en Convertir
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
