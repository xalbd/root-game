import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { FigureShape } from './PlayerMark.tsx';

const INK = '#1c1c1c';
/** How far the side of a piece shows below its front. */
const THICKNESS = 0.2;

/** A warrior or pawn as it stands on the table. For use within an SVG, around 0,0 with a radius of about 1. */
export function WoodenShape({
  faction,
  isBehind = false,
}: {
  faction: FactionId;
  /** Behind another one, where a face would only be in the way. */
  isBehind?: boolean;
}) {
  const { wooden, color } = factionUi(faction);
  if (!wooden) return <FigureShape faction={faction} />;
  const { body, lines, fills } = wooden;
  const wood = { d: body, fill: `var(--color-wooden-${color})`, stroke: INK, strokeWidth: 0.08 };
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <g transform={`translate(0 ${THICKNESS})`}>
        <path {...wood} />
        <path d={body} fill="#0007" />
      </g>
      <path {...wood} />
      {lines && !isBehind && <path d={lines} fill="none" stroke={INK} strokeWidth={0.08} />}
      {!isBehind && <path d={fills} fill={INK} fillRule="evenodd" />}
    </g>
  );
}

/** A pawn, with a white rim so that nobody takes it for a warrior and it stands out in a forest. For use within an SVG. */
export function Pawn({ faction, size }: { faction: FactionId; size: number }) {
  const { wooden } = factionUi(faction);
  const rim = { stroke: '#fff', strokeWidth: 0.4, strokeLinejoin: 'round', fill: '#fff' } as const;
  return (
    <g transform={`scale(${size})`}>
      {wooden ? (
        <>
          <path d={wooden.body} {...rim} />
          <path d={wooden.body} transform={`translate(0 ${THICKNESS})`} {...rim} />
        </>
      ) : (
        <circle r={1.2} {...rim} />
      )}
      <WoodenShape faction={faction} />
    </g>
  );
}

/** The same outside the map. Say what it is in text beside it. */
export function WoodenIcon({ faction, className = 'size-9' }: { faction: FactionId; className?: string }) {
  return (
    <svg viewBox="-1.25 -1.2 2.5 2.5" className={`shrink-0 ${className}`} aria-hidden="true">
      <WoodenShape faction={faction} />
    </svg>
  );
}
