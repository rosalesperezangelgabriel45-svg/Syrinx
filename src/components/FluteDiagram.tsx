import React from 'react';
import { FluteNoteInfo, HoleState } from '../types/music';

interface FluteDiagramProps {
  note: FluteNoteInfo | null;
  size?: 'sm' | 'md' | 'lg';
  showLabels?: boolean;
  className?: string;
}

const HOLE_LABELS = [
  'Pulgar (atrás)',
  '1 · Índice izq.',
  '2 · Medio izq.',
  '3 · Anular izq.',
  '4 · Índice der.',
  '5 · Medio der.',
  '6 · Anular der.',
  '7 · Meñique der.',
];

const CLOSED_COLOR = '#4FD1C5';
const OPEN_COLOR = '#11141A';
const STROKE_COLOR = '#4A5568';
const STROKE_ACTIVE = '#4FD1C5';

function SingleHole({
  cx,
  cy,
  r,
  state,
  isDouble = false,
  isThumb = false,
}: {
  cx: number;
  cy: number;
  r: number;
  state: HoleState;
  isDouble?: boolean;
  isThumb?: boolean;
}) {
  if (isDouble) {
    const subR = r * 0.43;
    const offset = r * 0.57;
    const leftFilled = state >= 0.5;
    const rightFilled = state === 1;
    return (
      <g>
        <circle
          cx={cx - offset}
          cy={cy}
          r={subR}
          fill={leftFilled ? CLOSED_COLOR : OPEN_COLOR}
          stroke={leftFilled ? STROKE_ACTIVE : STROKE_COLOR}
          strokeWidth={1.5}
        />
        <circle
          cx={cx + offset}
          cy={cy}
          r={subR}
          fill={rightFilled ? CLOSED_COLOR : OPEN_COLOR}
          stroke={rightFilled ? STROKE_ACTIVE : STROKE_COLOR}
          strokeWidth={1.5}
        />
      </g>
    );
  }

  const clipId = `half-hole-${isThumb ? 't' : Math.round(cy)}`;

  return (
    <g>
      {state === 0.5 && (
        <defs>
          <clipPath id={clipId}>
            <rect x={cx - r} y={cy - r} width={r} height={r * 2} />
          </clipPath>
        </defs>
      )}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={state === 1 ? CLOSED_COLOR : OPEN_COLOR}
        stroke={state > 0 ? STROKE_ACTIVE : STROKE_COLOR}
        strokeWidth={1.6}
      />
      {state === 0.5 && (
        <>
          <circle
            cx={cx}
            cy={cy}
            r={r - 0.8}
            fill={CLOSED_COLOR}
            clipPath={`url(#${clipId})`}
          />
          <line
            x1={cx}
            y1={cy - r + 1}
            x2={cx}
            y2={cy + r - 1}
            stroke={OPEN_COLOR}
            strokeWidth={1.3}
          />
        </>
      )}
    </g>
  );
}

export const FluteDiagram: React.FC<FluteDiagramProps> = ({
  note,
  size = 'lg',
  showLabels = true,
  className = '',
}) => {
  const fingering = note?.fingering ?? ([0, 0, 0, 0, 0, 0, 0, 0] as const);
  const [thumb, h1, h2, h3, h4, h5, h6, h7] = fingering;

  const dimensions =
    size === 'sm'
      ? { w: 120, h: 246 }
      : size === 'md'
        ? { w: 170, h: 332 }
        : { w: 224, h: 400 };

  const holePositions = [
    { y: 158, r: 10.5, state: h1, isDouble: false },
    { y: 192, r: 10.5, state: h2, isDouble: false },
    { y: 226, r: 10.5, state: h3, isDouble: false },
    { y: 274, r: 10.5, state: h4, isDouble: false },
    { y: 308, r: 10.5, state: h5, isDouble: false },
    { y: 342, r: 11.5, state: h6, isDouble: true },
    { y: 376, r: 11.5, state: h7, isDouble: true },
  ];

  const centerX = showLabels ? 104 : 100;
  const viewWidth = showLabels ? 238 : 168;

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      <svg
        viewBox={`0 0 ${viewWidth} 430`}
        style={{ width: dimensions.w, height: dimensions.h }}
        className="overflow-visible"
        role="img"
        aria-label={
          note
            ? `Digitación de flauta dulce para ${note.solfegeFull} (${note.pitch})`
            : 'Diagrama de flauta dulce sin nota seleccionada'
        }
      >
        <defs>
          <linearGradient id="darkFluteBody" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#161A22" />
            <stop offset="50%" stopColor="#1E232E" />
            <stop offset="100%" stopColor="#141820" />
          </linearGradient>
        </defs>

        {/* Minimalist headjoint */}
        <path
          d={`M ${centerX - 15} 20 L ${centerX + 15} 20 Q ${centerX + 22} 40 ${centerX + 22} 68 L ${centerX + 22} 112 L ${centerX - 22} 112 L ${centerX - 22} 68 Q ${centerX - 22} 40 ${centerX - 15} 20 Z`}
          fill="url(#darkFluteBody)"
          stroke="#2E3545"
          strokeWidth={1.4}
        />
        {/* Mouthpiece window */}
        <rect
          x={centerX - 8}
          y={68}
          width={16}
          height={20}
          rx={3}
          fill="#0B0D11"
          stroke="#2E3545"
          strokeWidth={1}
        />

        {/* Minimal ring */}
        <rect
          x={centerX - 25}
          y={110}
          width={50}
          height={10}
          rx={5}
          fill="#232936"
          stroke="#323A4A"
          strokeWidth={1.2}
        />

        {/* Main cylinder */}
        <rect
          x={centerX - 21}
          y={120}
          width={42}
          height={274}
          rx={4}
          fill="url(#darkFluteBody)"
          stroke="#2E3545"
          strokeWidth={1.4}
        />

        {/* Quiet hand divider line */}
        <line
          x1={centerX - 20}
          y1={250}
          x2={centerX + 20}
          y2={250}
          stroke="#2A3140"
          strokeWidth={1}
          strokeDasharray="3 3"
        />

        {/* Bottom foot ring */}
        <rect
          x={centerX - 24}
          y={392}
          width={48}
          height={9}
          rx={4.5}
          fill="#232936"
          stroke="#323A4A"
          strokeWidth={1.2}
        />
        <path
          d={`M ${centerX - 21} 401 L ${centerX + 21} 401 L ${centerX + 24} 413 L ${centerX - 24} 413 Z`}
          fill="url(#darkFluteBody)"
          stroke="#2E3545"
          strokeWidth={1.3}
        />

        {/* Back thumb hole */}
        <line
          x1={centerX - 40}
          y1={142}
          x2={centerX - 22}
          y2={142}
          stroke="#3A4356"
          strokeWidth={1.2}
          strokeDasharray="2 2"
        />
        <SingleHole cx={centerX - 52} cy={142} r={10.5} state={thumb} isThumb />
        {showLabels && (
          <text
            x={centerX - 52}
            y={123}
            textAnchor="middle"
            className="fill-[#6E778B] text-[10px] font-medium"
          >
            Atrás
          </text>
        )}

        {/* Front 7 holes */}
        {holePositions.map((hole, idx) => (
          <SingleHole
            key={idx}
            cx={centerX}
            cy={hole.y}
            r={hole.r}
            state={hole.state}
            isDouble={hole.isDouble}
          />
        ))}

        {/* Clean minimal labels */}
        {showLabels && (
          <g className="text-[10.5px]">
            <path
              d={`M ${centerX + 32} 152 L ${centerX + 38} 152 L ${centerX + 38} 232 L ${centerX + 32} 232`}
              fill="none"
              stroke="#2E3545"
              strokeWidth={1.2}
            />
            <text x={centerX + 46} y={144} className="fill-[#4FD1C5] font-medium text-[9.5px]">
              Izquierda
            </text>
            <text x={centerX + 46} y={162} className="fill-[#9BA3B4]">Índice</text>
            <text x={centerX + 46} y={196} className="fill-[#9BA3B4]">Medio</text>
            <text x={centerX + 46} y={230} className="fill-[#9BA3B4]">Anular</text>

            <path
              d={`M ${centerX + 32} 268 L ${centerX + 38} 268 L ${centerX + 38} 382 L ${centerX + 32} 382`}
              fill="none"
              stroke="#2E3545"
              strokeWidth={1.2}
            />
            <text x={centerX + 46} y={260} className="fill-[#4FD1C5] font-medium text-[9.5px]">
              Derecha
            </text>
            <text x={centerX + 46} y={278} className="fill-[#9BA3B4]">Índice</text>
            <text x={centerX + 46} y={312} className="fill-[#9BA3B4]">Medio</text>
            <text x={centerX + 46} y={346} className="fill-[#9BA3B4]">Anular</text>
            <text x={centerX + 46} y={380} className="fill-[#9BA3B4]">Meñique</text>
          </g>
        )}
      </svg>

      {showLabels && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#9BA3B4]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#4FD1C5]" aria-hidden="true" />
            Tapado
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full border border-[#4FD1C5]"
              style={{ background: 'linear-gradient(90deg, #4FD1C5 50%, #11141A 50%)' }}
              aria-hidden="true"
            />
            Medio
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#11141A] border border-[#4A5568]" aria-hidden="true" />
            Abierto
          </span>
        </div>
      )}

      {note && (
        <p className="sr-only">
          {HOLE_LABELS.map((label, idx) => {
            const st = fingering[idx];
            return `${label}: ${st === 1 ? 'tapado' : st === 0.5 ? 'medio tapado' : 'abierto'}`;
          }).join(', ')}
        </p>
      )}
    </div>
  );
};
