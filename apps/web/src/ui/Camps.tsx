import type { FactionId, MapInfo, PlayerView } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { championThing, type Thing } from '../lib/choose.ts';
import { watchedPaths } from '../lib/hirelings.ts';
import { join, type Names, warriors } from '../lib/names.ts';
import { factionAt } from '../lib/seats.ts';
import { about } from './AboutPiece.tsx';
import { type Camp, campsIn, type Layout, standOf } from './boardGeometry.ts';
import { grouped } from './Clearing.tsx';
import { CAMP_FIGURE, type CampRoom, campRoom } from './campRoom.ts';
import { Count, CrowdCount, MovableChampion, MovableWarriors } from './Movable.tsx';
import { WoodenShape } from './Wooden.tsx';

/* Warriors in a forest: those of a faction that roams there, and those of others who are held prisoner (Law 18.2.6). */

const factionOf = (view: PlayerView, { seat }: Camp): FactionId => factionAt(view, seat);
const isHeld = (view: PlayerView, camp: Camp) => !factionUi(factionOf(view, camp)).roams;

/** "the Thief and 2 warriors", "1 warrior held prisoner" */
export function campText(view: PlayerView, names: Names, camp: Camp): string {
  const { seat, champions, rest } = camp;
  const all = join([
    ...champions.map((name) => names.pieces({ seat, kind: 'warrior', name, count: 1 })),
    ...(rest > 0 ? [warriors(rest)] : []),
  ]);
  return isHeld(view, camp) ? `${all} held prisoner` : all;
}

type Figure = Camp & { faction: FactionId; name?: string; isHeld: boolean };
const figuresOf = (view: PlayerView, camps: Camp[]): Figure[] =>
  camps.flatMap((camp) => {
    const one = { ...camp, faction: factionOf(view, camp), isHeld: isHeld(view, camp) };
    return [...camp.champions.map((name) => ({ ...one, name })), ...(camp.rest > 0 ? [one] : [])];
  });
/** Where they are, from the letter of the forest. */
export const campsRoom = (view: PlayerView, map: MapInfo, layout: Layout, id: string): CampRoom =>
  campRoom(
    map,
    layout,
    id,
    {
      figures: figuresOf(view, campsIn(view, id)).length,
      ...othersIn(view, id),
    },
    watchedPaths(view),
  );
/** What else is in a forest. */
export const othersIn = (view: PlayerView, id: string) => ({
  tokens: grouped(view.forests?.[id] ?? []),
  pawns: Object.values(view.pawns).filter((at) => at?.at === 'forest' && at.forest === id).length,
});

/** Around 0,0, on a patch of earth so that dark pieces stand out from the trees. */
export function Camps({
  view,
  camps,
  room: { spots, width, height },
  at,
}: {
  view: PlayerView;
  camps: Camp[];
  room: CampRoom;
  at: Thing;
}) {
  const figures = figuresOf(view, camps);
  return (
    <>
      <rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        rx={27}
        fill="var(--color-path)"
        stroke="var(--color-path-edge)"
        strokeWidth={2.5}
      />
      {figures.map((figure, i) => (
        <g
          key={`${figure.seat} ${figure.name}`}
          className="piece"
          transform={`translate(${spots[i]?.x} ${(spots[i]?.y ?? 0) - 1})`}
        >
          <CampFigure {...figure} at={at} />
        </g>
      ))}
    </>
  );
}

function CampFigure({ seat, faction, name, champions, rest, isHeld, at }: Figure & { at: Thing }) {
  const size = CAMP_FIGURE;
  // They lie on their side, as on a real table.
  if (isHeld)
    return (
      <g data-prisoner={seat} {...about(`prisoner:${seat}`)}>
        <g transform={`rotate(-90) scale(${size * 0.9})`}>
          <WoodenShape faction={faction} name={name} />
        </g>
        {rest > 1 && <Count n={rest} {...{ size, faction }} />}
      </g>
    );
  if (name)
    return (
      <g {...about(championThing(seat, name))}>
        <MovableChampion {...{ seat, faction, name, at, size }} />
      </g>
    );
  const stand = { ...standOf([], 1, undefined, undefined), champions: [] };
  return (
    <>
      <MovableWarriors {...{ seat, faction, at, size, stand }} count={rest} lean={0.6} />
      <CrowdCount
        {...{ seat, faction, at, size }}
        count={rest}
        champions={champions.map((name) => ({ name, x: 0 }))}
      />
    </>
  );
}
