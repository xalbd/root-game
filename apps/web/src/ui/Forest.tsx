import type { PlayerView } from '@root/engine';
import type { KeyboardEvent } from 'react';
import { factionUi } from '../factions/index.ts';
import { type Marks, type Thing, thingOf } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { factionAt } from '../lib/seats.ts';
import { about } from './AboutPiece.tsx';
import {
  type Clearance,
  campsIn,
  FIGURE,
  FOREST_SPOT,
  forestLetterSpot,
  forestTokenSpots,
  LETTER,
  type Point,
  TOKEN,
} from './boardGeometry.ts';
import { Camps, campText } from './Camps.tsx';
import { grouped } from './Clearing.tsx';
import type { CampRoom } from './campRoom.ts';
import { CountPill, MovablePawn, MovableToken, Stack } from './Movable.tsx';
import { PieceShape } from './PieceIcon.tsx';
import { useDrop } from './useDrag.ts';

interface Props {
  id: string;
  at: Point;
  /** Its whole outline, on both sides of a river. */
  ground: string;
  view: PlayerView;
  /** Tokens keep clear of what is around it. */
  clearance: Clearance;
  /** Where warriors camp, if there are any. */
  room: CampRoom | null;
  /** Where pawns stand, from its letter. */
  pawnsAt: Point[];
  names: Names;
  marks: Marks;
  onThing: (thing: Thing) => void;
}

/** Pawns and tokens in a forest, and an edge round all of the forest if it can be chosen. */
export function Forest({ id, at, ground, clearance, view, room, pawnsAt, names, marks, onThing }: Props) {
  const thing = `forest:${id}`;
  // Also of a hireling (Law 22.2).
  const pawns = Object.entries(view.pawns).flatMap(([key, place]) =>
    place?.at === 'forest' && place.forest === id
      ? [{ seat: Number(key), faction: factionAt(view, Number(key)) }]
      : [],
  );
  const tokens = grouped(view.forests?.[id] ?? []);
  const spots = forestTokenSpots(tokens, clearance);
  const camps = campsIn(view, id);
  const pieces = [
    ...tokens.map(({ seat, name, count }, i) => {
      const faction = factionAt(view, seat);
      const token = thingOf({ type: 'piece', seat, kind: 'token', name });
      const piece = <PieceShape {...{ faction, name }} kind="token" size={TOKEN} />;
      return (
        <g key={`${seat} ${name}`} {...about(token)} transform={`translate(${spots[i]?.x} ${spots[i]?.y})`}>
          <MovableToken thing={token} at={thing} size={TOKEN}>
            <Stack count={count}>{piece}</Stack>
            {piece}
          </MovableToken>
          {count > 1 && (
            <g transform={`translate(${TOKEN / 2 + 5} -5)`}>
              <CountPill
                n={count}
                color={`var(--color-tile-${factionUi(faction).color})`}
                ink={`var(--color-on-tile-${factionUi(faction).color})`}
              />
            </g>
          )}
        </g>
      );
    }),
    // The letter that is printed there lies under the tokens.
    ...(room
      ? [
          <g key="camps" transform={`translate(${room.x} ${room.y})`}>
            <Camps {...{ view, camps, room }} at={thing} />
          </g>,
        ]
      : []),
    ...pawns.map(({ seat, faction }, i) => (
      <g
        key={seat}
        {...about(thingOf({ type: 'pawn', seat }))}
        transform={`translate(${pawnsAt[i]?.x ?? 0} ${pawnsAt[i]?.y ?? 0})`}
      >
        <MovablePawn {...{ seat, faction }} at={thing} size={FIGURE} />
      </g>
    )),
    // Over the pawns, since it says where they are. Where it can be chosen, `LegalLetters` draws it over the arrows.
    ...((tokens.length > 0 || camps.length > 0) && !marks.legal.has(thing)
      ? [<ForestLetter key="letter" id={id} at={letterSpot(spots, clearance, room)} />]
      : []),
  ];
  const drop = useDrop(thing);
  const isDropping = !!drop['data-dropping'];
  const label = [
    `Forest ${id}`,
    ...pawns.map(({ seat }) => `${names.seat(seat)}'s pawn is here`),
    ...camps.map((camp) => `${names.seat(camp.seat)}: ${campText(view, names, camp)}`),
    ...tokens.map((t) => names.pieces({ ...t, kind: 'token' })),
  ].join('. ');
  if (!marks.legal.has(thing) && !isDropping)
    return (
      <g className="forest" transform={`translate(${at.x} ${at.y})`}>
        {/* Pointing at the letter shows how far the forest goes. */}
        <path
          d={ground}
          transform={`translate(${-at.x} ${-at.y})`}
          className="forest-extent"
          pointerEvents="none"
        />
        <circle r={FOREST_SPOT} fill="transparent">
          {/* Not on the pieces, which say themselves what they are. */}
          <title>{label}</title>
        </circle>
        {pieces}
      </g>
    );
  const choose = () => onThing(thing);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    choose();
  };
  return (
    <g {...drop} className="cursor-pointer">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the button is the letter, this only makes it larger */}
      <path d={ground} fill="var(--color-can)" fillOpacity={0.14} onClick={choose} data-forest={id} />
      <g fill="none" className="legal-ring" pointerEvents="none" strokeLinejoin="round">
        <path d={ground} stroke="var(--color-can)" strokeWidth={11} />
        <path d={ground} stroke="#ffffff" strokeWidth={4} />
      </g>
      {/* biome-ignore lint/a11y/useSemanticElements: an HTML button can't be placed inside SVG */}
      <g
        role="button"
        tabIndex={0}
        data-legal=""
        aria-label={`${label}. You can choose this`}
        transform={`translate(${at.x} ${at.y})`}
        onClick={choose}
        onKeyDown={onKeyDown}
      >
        {tokens.length === 0 && camps.length === 0 ? (
          <circle r={FOREST_SPOT - 4} fill="var(--color-can)" stroke="#fff" strokeWidth={3} />
        ) : (
          <circle r={FOREST_SPOT} fill="transparent" />
        )}
        {pieces.length === 0 && (
          <text textAnchor="middle" dominantBaseline="central" fontSize={26} fontWeight={700} fill="#fff">
            {id}
          </text>
        )}
      </g>
      {/* Not in the button, whose name says it in words and not in these numbers. */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the button is under it */}
      <g transform={`translate(${at.x} ${at.y})`} onClick={choose}>
        {pieces}
      </g>
    </g>
  );
}

function letterSpot(tokens: Point[], clearance: Clearance, room: CampRoom | null): Point | undefined {
  const [first] = room?.spots ?? [];
  const beside = room &&
    first && { x: room.x + first.x - 6 - TOKEN / 2, y: room.y + first.y - 2 - TOKEN / 2 };
  return forestLetterSpot(tokens, clearance) ?? beside ?? undefined;
}

/** The letters of forests with something in them that can be chosen. An arrow that leads there would cover them. */
export const LegalLetters = ({
  forests,
  view,
  marks,
}: Pick<Props, 'view' | 'marks'> & {
  forests: (Pick<Props, 'id' | 'at' | 'room'> & { clearance: () => Clearance })[];
}) => (
  <>
    {forests.map(({ id, at, room, clearance }) => {
      const tokens = grouped(view.forests?.[id] ?? []);
      if (!marks.legal.has(`forest:${id}`) || (tokens.length === 0 && campsIn(view, id).length === 0))
        return null;
      const around = clearance();
      const spot = letterSpot(forestTokenSpots(tokens, around), around, room) ?? { x: 0, y: 0 };
      return <ForestLetter key={id} id={id} at={{ x: at.x + spot.x, y: at.y + spot.y }} legal />;
    })}
  </>
);

/** Beside a token in a forest, or whoever camps there. */
export const ForestLetter = ({
  id,
  at = { x: 0, y: 0 },
  legal = false,
}: {
  id: string;
  at?: Point | undefined;
  legal?: boolean;
}) => (
  <g transform={`translate(${at.x} ${at.y})`} pointerEvents="none">
    <circle
      r={legal ? LETTER + 2 : LETTER}
      fill={legal ? 'var(--color-can)' : 'var(--color-forest)'}
      stroke={legal ? '#fff' : 'var(--color-on-forest)'}
      strokeWidth={legal ? 2.5 : 1.5}
    />
    <text
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={15}
      fontWeight={700}
      fill={legal ? '#fff' : 'var(--color-on-forest)'}
    >
      {id}
    </text>
  </g>
);
