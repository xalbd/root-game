import type { FactionId, Seat } from '@root/engine';
import type { SVGProps } from 'react';
import { factionUi } from '../factions/index.ts';
import { thingOf } from '../lib/choose.ts';
import { suitPath } from './icons.tsx';
import { useGrab } from './useDrag.ts';

/** For use within an SVG, around 0,0. Buildings are square and tokens round, as on a real table. */
export function PieceShape({
  faction,
  name,
  kind,
  size,
}: {
  faction: FactionId;
  name: string;
  kind: 'building' | 'token';
  size: number;
}) {
  const { color, pieces } = factionUi(faction);
  const { icon, suit } = pieces[name] ?? {};
  const scale = size / (kind === 'building' ? 30 : 35);
  const half = size / 2;
  const fill = `var(--color-tile-${color})`;
  const outline = (props: SVGProps<SVGRectElement>) => (
    <rect
      x={-half}
      y={-half}
      width={size}
      height={size}
      rx={kind === 'building' ? size / 7 : half}
      {...props}
    />
  );
  return (
    <>
      {/* The edge of a thick piece of cardboard. */}
      {outline({ transform: `translate(0 ${size / 11})`, fill })}
      {outline({ transform: `translate(0 ${size / 11})`, fill: '#0009' })}
      {outline({ fill, stroke: 'white', strokeWidth: size / (kind === 'building' ? 17 : 14) })}
      <g transform={`scale(${scale}) translate(-12 -12)`}>
        {typeof icon === 'object' ? (
          <g transform="translate(12 12) scale(1.3) translate(-13.2 -11.2)">
            {icon.map((part) => (
              <path key={part.d} {...part} />
            ))}
          </g>
        ) : (
          <path d={icon} fill={`var(--color-on-tile-${color})`} fillRule="evenodd" />
        )}
      </g>
      {suit && (
        <g transform={`scale(${scale}) translate(0 1.5)`}>
          <circle r={7} fill={`var(--color-suit-${suit})`} />
          <path
            d={suitPath(suit)}
            transform="scale(.48) translate(-12 -12)"
            fill={`var(--color-on-${suit})`}
          />
        </g>
      )}
    </>
  );
}

/** The same outside the map. Say what it is in text beside it. */
export function PieceIcon({
  className = 'size-5',
  ...piece
}: {
  faction: FactionId;
  name: string;
  kind: 'building' | 'token';
  className?: string;
}) {
  return (
    <svg viewBox="-13 -13 26 26" className={`shrink-0 ${className}`} aria-hidden="true">
      <PieceShape {...piece} size={24} />
    </svg>
  );
}

/** A piece on a player's own board, from where it can be dragged onto the map. */
export function SupplyPiece({ seat, ...piece }: { seat: Seat } & Parameters<typeof PieceIcon>[0]) {
  const { kind, name } = piece;
  const grab = useGrab(thingOf({ type: 'piece', seat, kind, name }), thingOf({ at: 'supply', seat }));
  return (
    <span {...grab} className="shrink-0">
      <PieceIcon {...piece} />
    </span>
  );
}
