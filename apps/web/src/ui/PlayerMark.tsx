import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { factionArt } from '../lib/art.ts';

/** How far the longest side of a figure reaches, next to shapes with a radius of about 1. */
const REACH = 1.12;

/** The middle of the figure's widest part, where a number or a sign fits. */
export function labelSpot(faction: FactionId): { x: number; y: number } {
  const { figure } = factionUi(faction);
  return 'path' in figure ? { x: 0, y: figure.labelShift } : figure.label;
}

export function labelColor(faction: FactionId): string {
  const { figure, color } = factionUi(faction);
  return 'darkLabel' in figure && figure.darkLabel ? '#10240a' : `var(--color-on-${color})`;
}

/** Around 0,0. */
export function FigureShape({ faction }: { faction: FactionId }) {
  const { figure, color } = factionUi(faction);
  if ('path' in figure) {
    return <path d={figure.path} fill={`var(--color-player-${color})`} stroke="white" strokeWidth={0.12} />;
  }
  const scale = (2 * REACH) / Math.max(figure.width, figure.height);
  const [width, height] = [figure.width * scale, figure.height * scale];
  return <image href={factionArt(faction)} x={-width / 2} y={-height / 2} width={width} height={height} />;
}

/** Warriors: their player's figure, with a number inside. For use within an SVG. */
export function Piece({ faction, label, size }: { faction: FactionId; label: string; size: number }) {
  const at = labelSpot(faction);
  return (
    <>
      <g transform={`scale(${size})`}>
        <FigureShape faction={faction} />
      </g>
      <text
        x={at.x * size}
        y={at.y * size}
        textAnchor="middle"
        dominantBaseline="central"
        fontWeight={700}
        fill={labelColor(faction)}
      >
        {label}
      </text>
    </>
  );
}

/** A pawn, with a dark rim so that nobody takes it for warriors. For use within an SVG. */
export function Pawn({ faction, size }: { faction: FactionId; size: number }) {
  return (
    <g transform={`scale(${size})`}>
      <circle r={1.35} fill="var(--color-panel)" stroke="var(--color-ink)" strokeWidth={0.16} />
      <g transform="scale(.9)">
        <FigureShape faction={faction} />
      </g>
    </g>
  );
}

/** Stands for a player wherever their name is. */
export function PlayerMark({ faction, className = 'size-8' }: { faction: FactionId; className?: string }) {
  return (
    <svg viewBox="-1.25 -1.25 2.5 2.5" className={`shrink-0 ${className}`} aria-hidden="true">
      <FigureShape faction={faction} />
    </svg>
  );
}
