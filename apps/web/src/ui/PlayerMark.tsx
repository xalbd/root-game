import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';

/** Warriors: their player's shape and colour, with a number inside. For use within an SVG. */
export function Piece({ faction, label, size }: { faction: FactionId; label: string; size: number }) {
  const { shape, color } = factionUi(faction);
  return (
    <>
      <path
        d={shape.path}
        transform={`scale(${size})`}
        fill={`var(--color-player-${color})`}
        stroke="white"
        strokeWidth={0.12}
      />
      <text
        y={shape.labelShift * size}
        textAnchor="middle"
        dominantBaseline="central"
        fontWeight={700}
        fill={`var(--color-on-${color})`}
      >
        {label}
      </text>
    </>
  );
}

function Emblem({ faction }: { faction: FactionId }) {
  const { shape, color, emblem } = factionUi(faction);
  return (
    <>
      <path d={shape.path} fill={`var(--color-player-${color})`} stroke="white" strokeWidth={0.12} />
      <path
        d={emblem}
        transform={`translate(-.66 ${-0.6 + shape.labelShift}) scale(.055)`}
        fill={`var(--color-on-${color})`}
        fillRule="evenodd"
      />
    </>
  );
}

/** A pawn, with a dark rim so that nobody takes it for warriors. For use within an SVG. */
export function Pawn({ faction, size }: { faction: FactionId; size: number }) {
  return (
    <g transform={`scale(${size})`}>
      <circle r={1.35} fill="var(--color-panel)" stroke="var(--color-ink)" strokeWidth={0.16} />
      <g transform="scale(.95)">
        <Emblem faction={faction} />
      </g>
    </g>
  );
}

/** Stands for a player wherever their name is. */
export function PlayerMark({ faction, className = 'size-8' }: { faction: FactionId; className?: string }) {
  return (
    <svg viewBox="-1.25 -1.25 2.5 2.5" className={`shrink-0 ${className}`} aria-hidden="true">
      <Emblem faction={faction} />
    </svg>
  );
}
