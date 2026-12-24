import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { FigureShape } from './PlayerMark.tsx';

const INK = '#1c1c1c';
/** The front of a piece comes last, after its back: a thick piece of wood that stands, seen a little from above and from the left. */
const DEPTH = [0.75, 0.5, 0.25, 0].map(
  (t) => `translate(${(0.05 - 0.17 * t).toFixed(3)} ${(0.16 - 0.24 * t).toFixed(3)})`,
);
const FRONT = DEPTH.at(-1);

/** A warrior or pawn as it stands on the table. For use within an SVG, around 0,0 with a radius of about 1. */
export function WoodenShape({
  faction,
  isBehind = false,
  isChampion = false,
}: {
  faction: FactionId;
  /** The one with a name of its own. */
  isChampion?: boolean;
  /** Behind another one, where a face would only be in the way. */
  isBehind?: boolean;
}) {
  const { wooden, color, champion } = factionUi(faction);
  if (!wooden) return <FigureShape faction={faction} />;
  const { body, lines, fills } = wooden;
  const wood = { d: body, fill: `var(--color-wooden-${color})`, stroke: INK, strokeWidth: 0.08 };
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {isChampion && champion && (
        <>
          <Rim faction={faction} color="#fff" width={0.16} isChampion />
          <path {...wood} d={champion.flag} />
        </>
      )}
      {DEPTH.map((at) => (
        <path key={at} transform={at} d={body} fill={INK} stroke={INK} strokeWidth={0.08} />
      ))}
      {/* Its top and side catch the light. */}
      {DEPTH.map((at) => (
        <path
          key={at}
          transform={at}
          d={body}
          fill={`color-mix(in srgb, var(--color-wooden-${color}) 62%, #fff)`}
        />
      ))}
      <g transform={FRONT}>
        <path {...wood} />
        {lines && !isBehind && <path d={lines} fill="none" stroke={INK} strokeWidth={0.08} />}
        {!isBehind && <path d={fills} fill={INK} fillRule="evenodd" />}
      </g>
    </g>
  );
}

/** An edge round a piece, to be drawn under it. As thick as `width` where the piece leaves it in sight. */
export function Rim({
  faction,
  color,
  width,
  isChampion = false,
}: {
  faction: FactionId;
  color: string;
  width: number;
  isChampion?: boolean;
}) {
  const { wooden, figure, champion } = factionUi(faction);
  const look = { stroke: color, fill: color, strokeWidth: 2 * width, strokeLinejoin: 'round' } as const;
  if (!wooden) return <path d={figure.path} {...look} />;
  return (
    <>
      {isChampion && champion && <path d={champion.flag} {...look} />}
      {DEPTH.map((at) => (
        <path key={at} d={wooden.body} transform={at} {...look} />
      ))}
    </>
  );
}

/** A pawn, with a white rim so that nobody takes it for a warrior and it stands out in a forest. For use within an SVG. */
export const Pawn = ({ faction, size }: { faction: FactionId; size: number }) => (
  <g transform={`scale(${size})`}>
    <Rim faction={faction} color="#fff" width={0.2} />
    <WoodenShape faction={faction} />
  </g>
);

/** The same outside the map. Say what it is in text beside it. */
export function WoodenIcon({
  faction,
  isChampion = false,
  className = 'size-9',
}: {
  faction: FactionId;
  isChampion?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox={isChampion ? '-1.55 -2.15 3.4 3.4' : '-1.25 -1.2 2.5 2.5'}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <WoodenShape faction={faction} isChampion={isChampion} />
    </svg>
  );
}
