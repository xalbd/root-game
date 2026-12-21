import type { FactionId } from '@root/engine';
import { factionLook } from '../lib/names.ts';
import { labelShift, shapePath } from './icons.tsx';

/** A player's shape in their colour, with a short code or a number inside. For use within an SVG. */
export function Piece({ faction, label, size }: { faction: FactionId; label: string; size: number }) {
  const { shape, color } = factionLook(faction);
  return (
    <>
      <path
        d={shapePath(shape)}
        transform={`scale(${size})`}
        fill={`var(--color-player-${color})`}
        stroke="white"
        strokeWidth={0.12}
      />
      <text
        y={labelShift(shape) * size}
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

export function PlayerMark({ faction, className = 'size-8' }: { faction: FactionId; className?: string }) {
  return (
    <svg viewBox="-12.5 -12.5 25 25" className={`shrink-0 ${className}`} fontSize={8} aria-hidden="true">
      <Piece faction={faction} label={factionLook(faction).code} size={10.5} />
    </svg>
  );
}
