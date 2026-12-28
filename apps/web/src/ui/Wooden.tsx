import type { FactionId, PlayerView } from '@root/engine';
import { createContext, useContext } from 'react';
import { factionUi } from '../factions/index.ts';
import type { Wooden } from '../factions/types.ts';
import { FigureShape } from './PlayerMark.tsx';

const INK = '#1c1c1c';
/** The front of a piece comes last, after its back: a thick piece of wood that stands, seen a little from above and from the left. */
const DEPTH = [0.75, 0.5, 0.25, 0].map(
  (t) => `translate(${(0.05 - 0.17 * t).toFixed(3)} ${(0.16 - 0.24 * t).toFixed(3)})`,
);
const FRONT = DEPTH.at(-1);

/** An ordinary warrior is one without a name. */
const isNamed = (name: string | undefined): name is string => name !== undefined && name !== 'warrior';
/** Which piece the pawn of a faction is in this game, such as the Vagabond's character. */
export const PawnNames = createContext<Partial<Record<FactionId, string>>>({});
export const pawnNames = (view: PlayerView): Partial<Record<FactionId, string>> =>
  Object.fromEntries(
    view.seats.flatMap(({ faction, summary }) => {
      const name = faction && factionUi(faction).pawn?.(summary);
      return name ? [[faction, name]] : [];
    }),
  );

function useCarved(faction: FactionId, name: string | undefined): Wooden | undefined {
  const pawn = useContext(PawnNames)[faction];
  const { wooden, champions } = factionUi(faction);
  const own = isNamed(name) ? name : pawn;
  return (own && champions?.[own]) || wooden;
}

/** A warrior or pawn as it stands on the table. For use within an SVG, around 0,0 with a radius of about 1. */
export function WoodenShape({
  faction,
  isBehind = false,
  name,
}: {
  faction: FactionId;
  /** The engine's, for one with a name of its own. */
  name?: string | undefined;
  /** Behind another one, where a face would only be in the way. */
  isBehind?: boolean;
}) {
  const { color } = factionUi(faction);
  const wooden = useCarved(faction, name);
  if (!wooden) return <FigureShape faction={faction} />;
  const { body, fills, print = INK, wood = `var(--color-wooden-${color})` } = wooden;
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {isNamed(name) && <Rim {...{ faction, name }} color="#fff" width={0.16} />}
      {DEPTH.map((at) => (
        <path key={at} transform={at} d={body} fill={INK} stroke={INK} strokeWidth={0.08} />
      ))}
      {/* Its top and side catch the light. */}
      {DEPTH.map((at) => (
        <path key={at} transform={at} d={body} fill={`color-mix(in srgb, ${wood} 62%, #fff)`} />
      ))}
      <g transform={FRONT}>
        <path d={body} fill={wood} stroke={INK} strokeWidth={0.08} />
        {!isBehind && <path d={fills} fill={print} fillRule="evenodd" />}
      </g>
    </g>
  );
}

/** An edge round a piece, to be drawn under it. As thick as `width` where the piece leaves it in sight. */
export function Rim({
  faction,
  color,
  width,
  name,
}: {
  faction: FactionId;
  color: string;
  width: number;
  name?: string | undefined;
}) {
  const { figure } = factionUi(faction);
  const wooden = useCarved(faction, name);
  const look = { stroke: color, fill: color, strokeWidth: 2 * width, strokeLinejoin: 'round' } as const;
  if (!wooden) return <path d={figure.path} {...look} />;
  return (
    <>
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
  name,
  className = 'size-9',
}: {
  faction: FactionId;
  name?: string | undefined;
  className?: string;
}) {
  return (
    <svg
      viewBox={useCarved(faction, name)?.isTall ? '-1.55 -2.15 3.4 3.4' : '-1.25 -1.2 2.5 2.5'}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <WoodenShape {...{ faction, name }} />
    </svg>
  );
}
