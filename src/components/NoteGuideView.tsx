import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Play, Mic, Square, CheckCircle2, XCircle, RefreshCw, AlertCircle } from 'lucide-react';
import { FLUTE_NOTES, frequencyToNearestNote, formatNoteLabel } from '../data/fluteNotes';
import { FluteNoteInfo, NotationMode } from '../types/music';
import { fluteSynth } from '../utils/fluteAudio';
import { detectPitch } from '../utils/pitchDetector';
import { FluteDiagram } from './FluteDiagram';
import { SingleNoteStaff } from './MusicStaff';

interface NoteGuideViewProps {
  notationMode: NotationMode;
  onNotationModeChange: (mode: NotationMode) => void;
}

type FilterKey = 'nivel1' | 'nivel2' | 'nivel3' | 'todas';

const PRACTICE_POOL = FLUTE_NOTES.filter(
  (n) => (!n.isAccidental && n.octave === 5) || n.pitch === 'C6' || n.pitch === 'D6',
);

export const NoteGuideView: React.FC<NoteGuideViewProps> = ({
  notationMode,
  onNotationModeChange,
}) => {
  const [filter, setFilter] = useState<FilterKey>('nivel1');
  const [selectedNote, setSelectedNote] = useState<FluteNoteInfo>(
    FLUTE_NOTES.find((n) => n.pitch === 'G5') ?? FLUTE_NOTES[0],
  );
  const [isPlayingScale, setIsPlayingScale] = useState(false);
  const scaleTimerRef = useRef<number | null>(null);

  const [practiceActive, setPracticeActive] = useState(false);
  const [targetNote, setTargetNote] = useState<FluteNoteInfo>(
    FLUTE_NOTES.find((n) => n.pitch === 'B5') ?? FLUTE_NOTES[0],
  );
  const [practiceStatus, setPracticeStatus] = useState<'esperando' | 'correcto' | 'intento'>('esperando');
  const [streak, setStreak] = useState(0);
  const [micActive, setMicActive] = useState(false);
  const [micHeard, setMicHeard] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const matchFramesRef = useRef(0);

  const filteredNotes = FLUTE_NOTES.filter((n) => {
    if (filter === 'todas') return true;
    if (filter === 'nivel1') return n.level === 1;
    if (filter === 'nivel2') return n.level <= 2 && !n.isAccidental;
    return n.level === 3 || n.isAccidental;
  });

  const stopPracticeMic = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setMicActive(false);
    setMicHeard(null);
  };

  useEffect(() => {
    return () => {
      if (scaleTimerRef.current) window.clearTimeout(scaleTimerRef.current);
      stopPracticeMic();
      fluteSynth.stopAll();
    };
  }, []);

  const handleSelectNote = (note: FluteNoteInfo) => {
    setSelectedNote(note);
    fluteSynth.playNote(note.pitch, 0.85);
    if (practiceActive) {
      if (note.pitch === targetNote.pitch) {
        setPracticeStatus('correcto');
        setStreak((s) => s + 1);
      } else {
        setPracticeStatus('intento');
        setStreak(0);
      }
    }
  };

  const handlePlayScale = () => {
    if (isPlayingScale) {
      setIsPlayingScale(false);
      if (scaleTimerRef.current) window.clearTimeout(scaleTimerRef.current);
      fluteSynth.stopAll();
      return;
    }
    const notes = ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6']
      .map((p) => FLUTE_NOTES.find((n) => n.pitch === p))
      .filter((n): n is FluteNoteInfo => Boolean(n));
    setIsPlayingScale(true);
    let idx = 0;
    const step = () => {
      if (idx >= notes.length) {
        setIsPlayingScale(false);
        return;
      }
      setSelectedNote(notes[idx]);
      fluteSynth.playNote(notes[idx].pitch, 0.48);
      idx++;
      scaleTimerRef.current = window.setTimeout(step, 520);
    };
    step();
  };

  const pickNextTarget = () => {
    const candidates = PRACTICE_POOL.filter((n) => n.pitch !== targetNote.pitch);
    const next = candidates[Math.floor(Math.random() * candidates.length)];
    setTargetNote(next);
    setPracticeStatus('esperando');
    setMicHeard(null);
    matchFramesRef.current = 0;
    fluteSynth.playNote(next.pitch, 0.7);
  };

  const startPracticeMic = async () => {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      analyserRef.current = analyser;
      setMicActive(true);
      const buffer = new Float32Array(analyser.fftSize);

      const loop = () => {
        if (!analyserRef.current || !audioCtxRef.current) return;
        analyserRef.current.getFloatTimeDomainData(buffer);
        const res = detectPitch(buffer, audioCtxRef.current.sampleRate);
        if (res.frequency > 0 && res.clarity > 0.72) {
          const nearest = frequencyToNearestNote(res.frequency);
          if (nearest) {
            setMicHeard(nearest.note.pitch);
            if (nearest.note.pitch === targetNote.pitch) {
              matchFramesRef.current += 1;
              if (matchFramesRef.current >= 5) {
                setPracticeStatus('correcto');
                setStreak((s) => s + 1);
                matchFramesRef.current = 0;
              }
            } else {
              matchFramesRef.current = 0;
            }
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setMicError('Revisa el permiso de micrófono en tu navegador.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#F2F4F8]">Aprender notas</h1>
          <p className="mt-1.5 text-sm text-[#9BA3B4]">
            Toca una nota para ver su posición, digitación y sonido.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handlePlayScale}
            className="px-3.5 py-2 rounded-lg border border-[#2A3140] hover:bg-[#1A1E26] text-xs font-medium text-[#E2E8F0] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlayingScale ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlayingScale ? 'Detener' : 'Escala Do'}
          </button>
          <div className="inline-flex items-center gap-1 p-1 bg-[#13161C] border border-[#232833] rounded-lg">
            {(
              [
                { id: 'solfege', label: 'Do Re' },
                { id: 'american', label: 'C D' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onNotationModeChange(m.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  notationMode === m.id || (m.id === 'solfege' && notationMode === 'both')
                    ? 'bg-[#212734] text-[#F2F4F8]'
                    : 'text-[#8B93A5] hover:text-[#F2F4F8]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main minimalist learning stage */}
        <section className="lg:col-span-7 bg-[#13161C] border border-[#232833] rounded-2xl p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 pb-6 border-b border-[#1E232E]">
            <div>
              <h2 className="text-4xl font-semibold text-[#F2F4F8] tabular-nums">
                {formatNoteLabel(selectedNote.pitch, 'both')}
              </h2>
              <p className="mt-1.5 text-xs text-[#8B93A5] font-mono tabular-nums">
                {selectedNote.frequency.toFixed(1)} Hz · Soplo {selectedNote.breath.toLowerCase()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fluteSynth.playNote(selectedNote.pitch, 1.0)}
              className="px-4 py-2 rounded-lg bg-[#4FD1C5] hover:bg-[#6AE0D5] text-[#071A19] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Escuchar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center pt-6">
            <div className="sm:col-span-6 flex justify-center">
              <FluteDiagram note={selectedNote} size="lg" showLabels />
            </div>
            <div className="sm:col-span-6 space-y-5">
              <SingleNoteStaff note={selectedNote} />
              <p className="text-sm text-[#9BA3B4] leading-relaxed">{selectedNote.tip}</p>
              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#1E232E] text-xs">
                <div>
                  <span className="text-[#6E778B] block">Pulgar</span>
                  <span className="text-[#F2F4F8] font-medium mt-0.5 block">
                    {selectedNote.fingering[0] === 1
                      ? 'Tapado'
                      : selectedNote.fingering[0] === 0.5
                        ? 'Medio'
                        : 'Abierto'}
                  </span>
                </div>
                <div>
                  <span className="text-[#6E778B] block">Nivel</span>
                  <span className="text-[#F2F4F8] font-medium mt-0.5 block">
                    {selectedNote.level === 1 ? 'Básico' : selectedNote.level === 2 ? 'Intermedio' : 'Agudo / #'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right selector & quick challenge */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-[#13161C] border border-[#232833] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-1 p-1 bg-[#0B0D11] border border-[#232833] rounded-lg">
              {(
                [
                  { id: 'nivel1', label: 'Básicas' },
                  { id: 'nivel2', label: 'Naturales' },
                  { id: 'nivel3', label: 'Agudas' },
                  { id: 'todas', label: 'Todas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === tab.id ? 'bg-[#212734] text-[#F2F4F8]' : 'text-[#8B93A5] hover:text-[#F2F4F8]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {filteredNotes.map((n) => {
                const isSelected = n.pitch === selectedNote.pitch;
                return (
                  <button
                    key={n.pitch}
                    type="button"
                    onClick={() => handleSelectNote(n)}
                    className={`py-3 px-2 rounded-xl border text-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#4FD1C5] border-[#4FD1C5] text-[#071A19]'
                        : n.isAccidental
                          ? 'bg-[#10131A] border-[#232833] text-[#C5CBD8] hover:border-[#4FD1C5]/50'
                          : 'bg-[#0B0D11] border-[#232833] text-[#F2F4F8] hover:border-[#4FD1C5]/50'
                    }`}
                  >
                    <div className="text-sm font-semibold">
                      {notationMode === 'american' ? n.american : n.solfege}
                      <span className="text-[11px] opacity-75">{n.octave}</span>
                    </div>
                    <div className={`text-[10px] font-mono mt-0.5 ${isSelected ? 'text-[#071A19]/75' : 'text-[#6E778B]'}`}>
                      {notationMode === 'american' ? n.solfegeFull : n.pitch}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-[#13161C] border border-[#232833] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#F2F4F8]">Reto rápido</h3>
                <p className="text-xs text-[#6E778B] font-mono tabular-nums mt-0.5">Racha: {streak}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextActive = !practiceActive;
                  setPracticeActive(nextActive);
                  setPracticeStatus('esperando');
                  if (nextActive) fluteSynth.playNote(targetNote.pitch, 0.7);
                  else stopPracticeMic();
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  practiceActive
                    ? 'bg-[#212734] text-[#F2F4F8]'
                    : 'bg-[#142B2C] text-[#4FD1C5] hover:bg-[#1B3A3B]'
                }`}
              >
                {practiceActive ? 'Salir' : 'Practicar'}
              </button>
            </div>

            {practiceActive ? (
              <div className="space-y-3 pt-3 border-t border-[#1E232E]">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#8B93A5]">Toca o elige:</p>
                    <p className="font-display text-2xl font-semibold text-[#F2F4F8]">
                      {formatNoteLabel(targetNote.pitch, notationMode)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => fluteSynth.playNote(targetNote.pitch, 0.75)}
                      className="w-9 h-9 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] flex items-center justify-center text-[#4FD1C5] cursor-pointer"
                      aria-label="Escuchar"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={pickNextTarget}
                      className="w-9 h-9 rounded-lg border border-[#2A3140] hover:bg-[#1C212C] flex items-center justify-center text-[#9BA3B4] cursor-pointer"
                      aria-label="Siguiente"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {practiceStatus === 'correcto' && (
                  <p className="text-xs text-[#34D399] inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Correcto · {formatNoteLabel(targetNote.pitch, notationMode)}
                  </p>
                )}
                {practiceStatus === 'intento' && (
                  <p className="text-xs text-[#FBBF24] inline-flex items-center gap-1.5">
                    <XCircle className="w-4 h-4" />
                    Tocaste {formatNoteLabel(selectedNote.pitch, notationMode)}
                  </p>
                )}

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={micActive ? stopPracticeMic : startPracticeMic}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                      micActive
                        ? 'border-[#4FD1C5] bg-[#142B2C] text-[#4FD1C5]'
                        : 'border-[#2A3140] text-[#D1D7E3] hover:bg-[#1C212C]'
                    }`}
                  >
                    {micActive ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {micActive ? 'Detener' : 'Usar micrófono'}
                  </button>
                  {micActive && micHeard && (
                    <span className="text-xs font-mono text-[#9BA3B4]">
                      {formatNoteLabel(micHeard, notationMode)}
                    </span>
                  )}
                </div>

                {micError && (
                  <p className="text-xs text-[#F87171] inline-flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {micError}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#8B93A5]">
                Adivina la nota de oído o tócala con tu flauta frente al micrófono.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
