import React, { useEffect, useRef } from 'react';
import { FluteNoteInfo, NotationMode, SongNote } from '../types/music';
import { fitPitchToFlute, formatNoteShort, transposePitch } from '../data/fluteNotes';

interface SingleStaffProps {
  note: FluteNoteInfo;
  className?: string;
}

const LETTER_TO_DIATONIC: Record<string, number> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};

function getTrueTrebleStep(pitch: string): { step: number; accidental?: '#' | 'b' } | null {
  const match = pitch.match(/^([A-G])([#b]?)(\d)$/);
  if (!match) return null;
  const [, letter, acc, octStr] = match;
  const octave = Number(octStr);
  const step = (octave - 4) * 7 + (LETTER_TO_DIATONIC[letter] ?? 0);
  return {
    step,
    accidental: acc === '#' || acc === 'b' ? acc : undefined,
  };
}

const LINE_SPACING = 11;
const HALF_STEP = LINE_SPACING / 2;

function stepToY(step: number, topLineY: number): number {
  return topLineY + (10 - step) * HALF_STEP;
}

function TrebleClefGlyph({ x, topLineY }: { x: number; topLineY: number }) {
  return (
    <text
      x={x}
      y={topLineY + LINE_SPACING * 3.85}
      fontSize={LINE_SPACING * 6.0}
      fill="#C5CBD8"
      style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
      aria-hidden="true"
    >
      𝄞
    </text>
  );
}

function LedgerLines({
  cx,
  step,
  topLineY,
  halfWidth = 11,
}: {
  cx: number;
  step: number;
  topLineY: number;
  halfWidth?: number;
}) {
  const lines: number[] = [];
  for (let s = 12; s <= step; s += 2) lines.push(s);
  for (let s = 0; s >= step; s -= 2) lines.push(s);
  return (
    <>
      {lines.map((s) => {
        const y = stepToY(s, topLineY);
        return (
          <line
            key={s}
            x1={cx - halfWidth}
            y1={y}
            x2={cx + halfWidth}
            y2={y}
            stroke="#4A5568"
            strokeWidth={1.25}
          />
        );
      })}
    </>
  );
}

export const SingleNoteStaff: React.FC<SingleStaffProps> = ({ note, className = '' }) => {
  const topLineY = 92;
  const width = 260;
  const height = 166;
  const info = getTrueTrebleStep(note.pitch);
  const noteX = 152;
  const noteY = info ? stepToY(info.step, topLineY) : stepToY(6, topLineY);
  const isAboveMiddle = (info?.step ?? 6) >= 6;
  const stemEndY = isAboveMiddle ? noteY + 34 : noteY - 34;

  return (
    <div className={`w-full overflow-hidden rounded-xl bg-[#0F1218] border border-[#232833] p-2 ${className}`}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto max-h-[166px]"
        role="img"
        aria-label={`Pentagrama mostrando la nota ${note.solfegeFull}`}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <line
            key={i}
            x1={18}
            y1={topLineY + i * LINE_SPACING}
            x2={width - 18}
            y2={topLineY + i * LINE_SPACING}
            stroke="#2C3444"
            strokeWidth={1.15}
          />
        ))}

        <line x1={18} y1={topLineY} x2={18} y2={topLineY + 4 * LINE_SPACING} stroke="#4A5568" strokeWidth={1.3} />
        <line x1={width - 18} y1={topLineY} x2={width - 18} y2={topLineY + 4 * LINE_SPACING} stroke="#4A5568" strokeWidth={1.3} />

        <TrebleClefGlyph x={26} topLineY={topLineY} />

        {note.octave >= 6 && (
          <text
            x={width - 24}
            y={topLineY + 4 * LINE_SPACING + 22}
            textAnchor="end"
            className="fill-[#6E778B] text-[10px] font-mono"
          >
            8ª aguda
          </text>
        )}

        {info && (
          <g>
            <circle cx={noteX} cy={noteY} r={14} fill="#4FD1C5" opacity={0.14} />
            <LedgerLines cx={noteX} step={info.step} topLineY={topLineY} halfWidth={13} />

            {info.accidental && (
              <text
                x={noteX - 20}
                y={noteY + 6}
                fontSize={19}
                fill="#4FD1C5"
                fontWeight={600}
                textAnchor="middle"
              >
                {info.accidental === '#' ? '♯' : '♭'}
              </text>
            )}

            <line
              x1={isAboveMiddle ? noteX - 6.8 : noteX + 6.8}
              y1={noteY}
              x2={isAboveMiddle ? noteX - 6.8 : noteX + 6.8}
              y2={stemEndY}
              stroke="#4FD1C5"
              strokeWidth={1.9}
              strokeLinecap="round"
            />

            <ellipse
              cx={noteX}
              cy={noteY}
              rx={7.6}
              ry={5.6}
              fill="#4FD1C5"
              transform={`rotate(-18 ${noteX} ${noteY})`}
            />
          </g>
        )}
      </svg>
    </div>
  );
};

interface SongStaffProps {
  notes: SongNote[];
  timeSignature?: string;
  activeIndex: number;
  notationMode: NotationMode;
  transposeOffset?: number;
  onSelectNote?: (index: number) => void;
  autoScroll?: boolean;
}

export const SongStaff: React.FC<SongStaffProps> = ({
  notes,
  timeSignature = '4/4',
  activeIndex,
  notationMode,
  transposeOffset = 0,
  onSelectNote,
  autoScroll = true,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const beatsPerMeasure = Number(timeSignature.split('/')[0]) || 4;
  const topLineY = 74;
  const noteGap = 52;
  const startX = 96;
  const totalWidth = Math.max(680, startX + notes.length * noteGap + 60);
  const height = 188;

  useEffect(() => {
    if (!autoScroll || activeIndex < 0 || !scrollRef.current) return;
    const container = scrollRef.current;
    const targetX = startX + activeIndex * noteGap;
    const desiredScroll = Math.max(0, targetX - container.clientWidth * 0.42);
    container.scrollTo({ left: desiredScroll, behavior: 'smooth' });
  }, [activeIndex, autoScroll]);

  const barlines: number[] = [];
  let runningBeats = 0;
  notes.forEach((n, idx) => {
    runningBeats += n.beats;
    if (runningBeats >= beatsPerMeasure - 0.01 && idx < notes.length - 1) {
      barlines.push(startX + idx * noteGap + noteGap * 0.5);
      runningBeats = 0;
    }
  });

  return (
    <div
      ref={scrollRef}
      className="w-full overflow-x-auto rounded-xl border border-[#232833] bg-[#0F1218] px-2 py-2"
    >
      <svg
        viewBox={`0 0 ${totalWidth} ${height}`}
        style={{ width: totalWidth, height }}
        className="block select-none"
        role="img"
        aria-label="Pentagrama interactivo de la canción"
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <line
            key={i}
            x1={12}
            y1={topLineY + i * LINE_SPACING}
            x2={totalWidth - 16}
            y2={topLineY + i * LINE_SPACING}
            stroke="#262D3B"
            strokeWidth={1.1}
          />
        ))}

        <line x1={12} y1={topLineY} x2={12} y2={topLineY + 4 * LINE_SPACING} stroke="#4A5568" strokeWidth={1.3} />

        <TrebleClefGlyph x={18} topLineY={topLineY} />

        <g className="fill-[#C5CBD8] font-semibold" style={{ fontFamily: 'Outfit, sans-serif' }}>
          <text x={58} y={topLineY + LINE_SPACING * 1.78} fontSize={17} textAnchor="middle">
            {timeSignature.split('/')[0] || '4'}
          </text>
          <text x={58} y={topLineY + LINE_SPACING * 3.78} fontSize={17} textAnchor="middle">
            {timeSignature.split('/')[1] || '4'}
          </text>
        </g>

        {barlines.map((bx, i) => (
          <line
            key={i}
            x1={bx}
            y1={topLineY}
            x2={bx}
            y2={topLineY + 4 * LINE_SPACING}
            stroke="#2F3747"
            strokeWidth={1}
          />
        ))}

        <line x1={totalWidth - 22} y1={topLineY} x2={totalWidth - 22} y2={topLineY + 4 * LINE_SPACING} stroke="#4A5568" strokeWidth={1.1} />
        <line x1={totalWidth - 16} y1={topLineY} x2={totalWidth - 16} y2={topLineY + 4 * LINE_SPACING} stroke="#4A5568" strokeWidth={2.8} />

        {notes.map((n, idx) => {
          const x = startX + idx * noteGap;
          const isActive = idx === activeIndex;
          const transposed = n.pitch === 'R' ? 'R' : transposePitch(n.pitch, transposeOffset);
          const fitted = transposed === 'R' ? null : fitPitchToFlute(transposed);
          const displayPitch = fitted?.pitch ?? transposed;
          const stepInfo = displayPitch !== 'R' ? getTrueTrebleStep(displayPitch) : null;
          const needsOctaveMark = (stepInfo?.step ?? 0) > 15;
          const renderStep = stepInfo ? (needsOctaveMark ? stepInfo.step - 7 : stepInfo.step) : 6;
          const y = stepToY(renderStep, topLineY);
          const isHollow = n.beats >= 2;
          const isWhole = n.beats >= 4;
          const isEighth = n.beats < 0.75;
          const isDotted = n.beats === 1.5 || n.beats === 3 || n.beats === 0.75;
          const noteColor = isActive ? '#4FD1C5' : '#E2E8F0';
          const shortLabel = formatNoteShort(displayPitch, notationMode);

          return (
            <g
              key={idx}
              onClick={() => onSelectNote?.(idx)}
              className="cursor-pointer"
            >
              <rect
                x={x - 22}
                y={8}
                width={44}
                height={height - 16}
                rx={10}
                fill={isActive ? 'rgba(79, 209, 197, 0.12)' : 'transparent'}
                stroke={isActive ? 'rgba(79, 209, 197, 0.5)' : 'transparent'}
                strokeWidth={1}
              />

              {n.section && (
                <text
                  x={x}
                  y={22}
                  textAnchor="middle"
                  className="fill-[#4FD1C5] text-[10px] font-medium"
                >
                  {n.section}
                </text>
              )}

              {needsOctaveMark && (
                <text x={x} y={36} textAnchor="middle" className="fill-[#6E778B] text-[9px] font-mono">
                  8ª
                </text>
              )}

              {displayPitch === 'R' ? (
                <text
                  x={x}
                  y={topLineY + LINE_SPACING * 2.6}
                  textAnchor="middle"
                  fontSize={22}
                  fill={isActive ? '#4FD1C5' : '#6E778B'}
                >
                  {n.beats >= 2 ? '𝄼' : '𝄽'}
                </text>
              ) : (
                <g>
                  <LedgerLines cx={x} step={renderStep} topLineY={topLineY} halfWidth={10} />

                  {stepInfo?.accidental && (
                    <text
                      x={x - 14}
                      y={y + 4.5}
                      fontSize={14}
                      fill={noteColor}
                      fontWeight={600}
                      textAnchor="middle"
                    >
                      {stepInfo.accidental === '#' ? '♯' : '♭'}
                    </text>
                  )}

                  {!isWhole && (
                    <>
                      <line
                        x1={renderStep >= 6 ? x - 5.6 : x + 5.6}
                        y1={y}
                        x2={renderStep >= 6 ? x - 5.6 : x + 5.6}
                        y2={renderStep >= 6 ? y + 28 : y - 28}
                        stroke={noteColor}
                        strokeWidth={1.6}
                        strokeLinecap="round"
                      />
                      {isEighth && (
                        <path
                          d={
                            renderStep >= 6
                              ? `M ${x - 5.6} ${y + 28} Q ${x + 5} ${y + 23} ${x + 3} ${y + 13}`
                              : `M ${x + 5.6} ${y - 28} Q ${x + 15} ${y - 23} ${x + 12} ${y - 13}`
                          }
                          fill="none"
                          stroke={noteColor}
                          strokeWidth={1.7}
                          strokeLinecap="round"
                        />
                      )}
                    </>
                  )}

                  <ellipse
                    cx={x}
                    cy={y}
                    rx={6.4}
                    ry={4.8}
                    fill={isHollow ? '#0F1218' : noteColor}
                    stroke={noteColor}
                    strokeWidth={isHollow ? 1.8 : 0}
                    transform={`rotate(-18 ${x} ${y})`}
                  />

                  {isDotted && (
                    <circle cx={x + 10.5} cy={y - 1} r={2} fill={noteColor} />
                  )}
                </g>
              )}

              <text
                x={x}
                y={topLineY + 4 * LINE_SPACING + 30}
                textAnchor="middle"
                className={`text-[11px] ${
                  isActive ? 'fill-[#4FD1C5] font-semibold' : 'fill-[#C5CBD8] font-medium'
                }`}
              >
                {shortLabel}
              </text>

              {n.lyric && (
                <text
                  x={x}
                  y={topLineY + 4 * LINE_SPACING + 48}
                  textAnchor="middle"
                  className="fill-[#6E778B] text-[10.5px]"
                >
                  {n.lyric}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
