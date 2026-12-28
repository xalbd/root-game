import type { FactionId, Seat } from '@root/engine';
import type { SVGProps } from 'react';
import { factionUi } from '../factions/index.ts';
import type { PieceLook } from '../factions/types.ts';
import { thingOf } from '../lib/choose.ts';
import { useGrab } from './useDrag.ts';

const isPicture = (icon: PieceLook['icon'] | undefined): icon is { picture: string } =>
  typeof icon === 'object' && 'picture' in icon;

/** For use within an SVG, around 0,0. Buildings are square and tokens round, as on a real table. */
export function PieceShape({
  faction,
  name,
  kind,
  isFaceDown = false,
  showsValue = true,
  size,
}: {
  faction: FactionId;
  name: string;
  kind: 'building' | 'token';
  /** What only its owner can see: on the colour of the back. */
  isFaceDown?: boolean;
  /** Not where the words beside it say what it is worth. */
  showsValue?: boolean;
  size: number;
}) {
  const { color, pieces } = factionUi(faction);
  const { icon, tile, value: worth } = pieces[name] ?? {};
  const value = showsValue ? worth : undefined;
  const scale = size / (kind === 'building' ? 30 : 35);
  const half = size / 2;
  const back = Object.values(pieces).find((p) => p.tile)?.tile;
  const fill = (isFaceDown ? back : tile) ?? `var(--color-tile-${color})`;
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
      {outline({ fill })}
      {isPicture(icon) && (
        <image
          href={icon.picture}
          x={-half}
          y={-half}
          width={size}
          height={size}
          transform={value === undefined ? undefined : `translate(${-size / 6}) scale(.72)`}
        />
      )}
      {outline({ fill: 'none', stroke: 'white', strokeWidth: size / (kind === 'building' ? 17 : 14) })}
      <g
        transform={`scale(${scale})${value === undefined ? '' : ' translate(-6 0) scale(.72)'} translate(-12 -12)`}
      >
        {typeof icon === 'string' && (
          <path d={icon} fill={`var(--color-on-tile-${color})`} fillRule="evenodd" />
        )}
      </g>
      {value !== undefined && (
        <text
          x={size * 0.2}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={size * 0.56}
          fontWeight={800}
          fill={`var(--color-on-tile-${color})`}
        >
          {value}
        </text>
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
  showsValue?: boolean;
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
