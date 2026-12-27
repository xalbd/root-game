import type {
  ClearingId,
  ClearingSuit,
  ClearingView,
  Item,
  MapInfo,
  PieceView,
  PlayerView,
  Seat,
} from '@root/engine';
import type { KeyboardEvent, SVGProps } from 'react';
import { factionUi } from '../factions/index.ts';
import { itemArt, landmarkArt, landmarkCard } from '../lib/art.ts';
import { championThing, clearingThing, thingOf } from '../lib/choose.ts';
import { actionSpot } from '../lib/drop.ts';
import { goalOf } from '../lib/goal.ts';
import { isHireling } from '../lib/hirelings.ts';
import { clearingNumber, count, type Names, warriors } from '../lib/names.ts';
import { factionAt, seatsOf } from '../lib/seats.ts';
import { about } from './AboutPiece.tsx';
import {
  besideFirst,
  CLEARING,
  championsIn,
  clearingRim,
  FIGURE,
  LABEL_HEIGHT,
  lineUp,
  type Point,
  pawnsAt,
  RULER,
  ranksOf,
  SLOT,
  slotSpots,
  spotFor,
  standingIn,
  standOf,
  TOKEN,
  tokenSpots,
} from './boardGeometry.ts';
import { reads } from './CardZoom.tsx';
import { CROWN, suitPath } from './icons.tsx';
import { EDGE } from './landmarkSpots.ts';
import {
  CountPill,
  CrowdCount,
  Foe,
  FoeBadge,
  MovableChampion,
  MovablePawn,
  MovableToken,
  MovableWarriors,
  Stack,
} from './Movable.tsx';
import { PieceShape } from './PieceIcon.tsx';
import { FigureShape } from './PlayerMark.tsx';
import { Swords } from './Swords.tsx';
import { TokenAsked } from './TokenAsked.tsx';
import { Turf } from './Turf.tsx';
import { useIsCost } from './useCosts.ts';
import { useDrop } from './useDrag.ts';

type Place = MapInfo['clearings'][number];
interface Props {
  clearing: ClearingView;
  place: Place;
  at: Point;
  view: PlayerView;
  names: Names;
  legal: boolean;
  /** Others can be chosen, but this one can't. */
  aside: boolean;
  chosen: boolean;
  battle: boolean;
  /** Then its dice lie where the swords were. */
  thrown: boolean;
  /** How much of what is being chosen comes from here. */
  amount: { value: number; max: number } | undefined;
  /** What sets it apart from the others that can be chosen. */
  note: string | undefined;
  active: boolean;
  /** Its priority marker, while the bots that go by it are being read about. */
  priority: number | null;
  onChoose: () => void;
}

/** Who stands here, and where and how each of them does. */
function armiesIn(view: PlayerView, clearing: ClearingView) {
  const armies = lineUp(view, clearing);
  const standing = standingIn(view, clearing);
  const apart = besideFirst(standing, armies);
  const ranks = ranksOf(standing, armies);
  const armyOf = (seat: Seat) => {
    const names = championsIn(view, seat, { at: 'clearing', clearing: clearing.id });
    const { x, y } = spotFor(seat, armies);
    const lean = crowdLean(x);
    return {
      x,
      y,
      lean,
      n: (clearing.warriors[seat] ?? 0) - names.length,
      stand: standOf(names, lean, apart.get(seat), ranks.get(seat)),
    };
  };
  return { armies, armyOf };
}

/** The numbers on the crowds. A leader counts as well: they fight like any other. */
export function CrowdCounts({ view, clearing }: { view: PlayerView; clearing: ClearingView }) {
  const { armies, armyOf } = armiesIn(view, clearing);
  return armies.map((seat) => {
    const { x, y, n, stand } = armyOf(seat);
    const { champions, places, number } = stand;
    // Behind their leader the others hardly show, so it goes on whoever is in front.
    const middle = champions.length > 0 && !places ? 0 : number;
    return (
      n > 0 &&
      n + champions.length > 1 &&
      middle !== null && (
        <g key={seat} pointerEvents="none" transform={`translate(${x + middle} ${y})`}>
          <CrowdCount
            {...{ seat, champions }}
            leaders={champions.length}
            size={FIGURE}
            at={clearingThing(clearing.id)}
            count={n}
          />
        </g>
      )
    );
  });
}

const [LEFT, TOP] = [-CLEARING.width / 2, -CLEARING.height / 2];

export function Clearing({
  clearing,
  place,
  at,
  view,
  names,
  legal,
  aside,
  chosen,
  battle,
  thrown,
  amount,
  note,
  active,
  priority,
  onChoose,
}: Props) {
  const thing = clearingThing(clearing.id);
  const drop = useDrop(thing);
  const dropping = drop['data-dropping'];
  const here = { at: 'clearing', clearing: clearing.id } as const;
  const { armies, armyOf } = armiesIn(view, clearing);
  const pawns = pawnsAt(view, clearing.id);
  const isScorched = isScorchedIn(view, clearing.id);
  const present = seatsOf(view).flatMap((seat) => {
    const pieces = piecesOf(clearing, seat, names, championsIn(view, seat, here));
    if (pawns.includes(seat)) pieces.push('their pawn');
    return pieces.length > 0 ? [`${names.seat(seat)}: ${pieces.join(', ')}`] : [];
  });
  const activated = [...clearing.buildings, ...clearing.tokens].filter((p) => p.activated).length;
  const ruler = view.seats.find((s) => s.seat === clearing.ruler);
  const goal = ruler && goalOf(ruler, view, names);
  const winsBy = goal?.isMet && goal.ruled.includes(clearing.id);
  const label = [
    names.clearing(clearing.id),
    clearing.suits && `counts as ${clearing.suits.join(' and ')}`,
    present.length ? present.join('. ') : 'no pieces',
    clearing.ruler === null ? 'no one rules' : `${names.seat(clearing.ruler)} rules`,
    winsBy && 'this may win them the game by dominance',
    isScorched && 'burned down, so nothing can be placed or moved here',
    slotText(clearing),
    activated > 0 && `${count(activated, 'piece')} here already crafted this turn`,
    battle && 'battle here now',
    legal && `you can choose this${note ? ` (${note})` : ''}`,
    chosen && 'chosen',
    priority && `number ${priority} in the order of the bots`,
    amount && `${amount.value} of ${amount.max} taken from here`,
  ]
    .filter(Boolean)
    .join('. ');
  const rulerFaction = clearing.ruler === null ? null : factionAt(view, clearing.ruler);
  const rulerLook = rulerFaction !== null && factionUi(rulerFaction);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onChoose();
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: an HTML button can't be placed inside SVG
    <g
      {...drop}
      role="button"
      tabIndex={0}
      data-legal={legal || undefined}
      aria-label={label}
      aria-disabled={!active}
      transform={`translate(${at.x} ${at.y})`}
      className={`outline-none group ${active ? 'cursor-pointer' : ''}`}
      onClick={onChoose}
      onKeyDown={onKeyDown}
    >
      {/* The edge of the ground, which lies a little above the woods. */}
      <Ground id={clearing.id} grow={2} transform="translate(0 7)" fill="#0006" />
      {(legal || chosen || battle || dropping) && (
        <Highlight id={clearing.id} pulsing={dropping ? dropping === 'legal' : legal} />
      )}
      {/* Dark on both sides, because a ruler's colour can be close to that of the ground or the trees. */}
      <Ground id={clearing.id} grow={2} fill="#1c1c1c" />
      <Ground
        id={clearing.id}
        fill={rulerLook ? `var(--color-player-${rulerLook.color})` : 'var(--color-path-edge)'}
      />
      {rulerLook && <Ground id={clearing.id} grow={winsBy ? -4 : -8} fill="#1c1c1c" />}
      {winsBy && <Ground id={clearing.id} grow={-5.5} fill="var(--color-near-win)" />}
      {winsBy && <Ground id={clearing.id} grow={-11.5} fill="#1c1c1c" />}
      <Ground
        id={clearing.id}
        grow={winsBy ? -13 : rulerLook ? -9.5 : -4}
        // Law 16.2.1.1: a Militant enclave covers the suit.
        fill={
          isScorched ? 'var(--color-scorched)' : `var(--color-ground-${covering(clearing) ?? clearing.suit})`
        }
      />
      {/* Trodden in the middle, where the light falls. */}
      <Ground id={clearing.id} grow={-20} fill="var(--color-trodden)" />
      <Ground id={clearing.id} grow={-32} fill="var(--color-trodden)" />
      {!isScorched && <Turf id={clearing.id} />}
      <Slots clearing={clearing} view={view} />
      {fromTheEdges(view, armies).map(({ seat, faction }) => {
        const { x, y, lean, n, stand } = armyOf(seat);
        return (
          <g
            key={seat}
            {...(isHireling(faction) && about(thingOf({ type: 'warrior', seat })))}
            className="piece"
            transform={`translate(${x} ${y})`}
          >
            {(n > 0 || stand.champions.length > 0) && (
              <Foe seat={seat} at={thing} shape="figure">
                <MovableWarriors {...{ seat, faction, lean, stand }} at={thing} count={n} size={FIGURE} />
                {/* The first in front of the others. */}
                {stand.champions.toReversed().map(({ name, x }) => (
                  <g key={name} {...about(championThing(seat, name))} transform={`translate(${x} 0)`}>
                    <MovableChampion {...{ seat, faction, name }} at={thing} size={FIGURE} />
                  </g>
                ))}
              </Foe>
            )}
            {pawns.includes(seat) && (
              <g {...about(thingOf({ type: 'pawn', seat }))}>
                <Foe seat={seat} at={thing} shape="figure">
                  <MovablePawn {...{ seat, faction }} at={thing} size={FIGURE} />
                </Foe>
              </g>
            )}
          </g>
        );
      })}
      <Tokens clearing={clearing} view={view} />
      {/* Over the tokens, so that no number is ever hidden. */}
      <CrowdCounts {...{ view, clearing }} />
      <FoeBadges {...{ clearing, armies, pawns }} tree={treetopIn(view, clearing.id)} />
      {aside && !dropping && (
        <Ground id={clearing.id} grow={3} fill="#141a14" opacity={0.35} pointerEvents="none" />
      )}
      <SuitLabel place={place} isCovered={covering(clearing) !== null} />
      <OtherSuits clearing={clearing} />
      {rulerFaction !== null && (
        <g {...about(`ruler:${clearing.id}`)} transform={`translate(${RULER.x} ${RULER.y}) scale(1.18)`}>
          <RulerShield faction={rulerFaction} winsBy={winsBy} />
        </g>
      )}
      {isScorched && <Torch />}
      {battle && !thrown && <BattleMarker />}
      {priority !== null && <PriorityMarker n={priority} />}
      {amount && <Amount {...amount} />}
      <Ground
        id={clearing.id}
        grow={8}
        className="opacity-0 group-focus-visible:opacity-100"
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth={4}
        strokeDasharray="12 7"
      />
    </g>
  );
}

/** Inwards, and only as far as the front figure of the next army. */
export const crowdLean = (x: number) => (x > 0 ? -1 : 1);

/** Crowds lean inwards, so the armies further in are drawn later: no front figure is ever covered. */
const fromTheEdges = (view: PlayerView, armies: Seat[]) =>
  armies
    .toSorted((a, b) => Math.abs(spotFor(b, armies).x) - Math.abs(spotFor(a, armies).x))
    .map((seat) => ({ seat, faction: factionAt(view, seat) }));

type Group = { seat: Seat; name: string; count: number; face?: PieceView['face'] };
/** Pieces of one kind and owner, which lie together. */
export const grouped = (pieces: PieceView[]): Group[] =>
  [...Map.groupBy(pieces, (p) => `${p.seat}:${p.name}:${p.face?.name}`).values()].flatMap((list) =>
    list[0]
      ? [
          {
            seat: list[0].seat,
            name: list[0].name,
            count: list.length,
            ...(list[0].face && { face: list[0].face }),
          },
        ]
      : [],
  );

/** "4 warriors", "a sawmill", "3 wood" */
export function piecesOf(clearing: ClearingView, seat: Seat, names: Names, champions: string[]): string[] {
  const own = (kind: 'building' | 'token', pieces: ClearingView['tokens']) =>
    grouped(pieces.filter((p) => p.seat === seat)).map((p) => {
      const what = names.pieces({ ...p, name: p.face?.name ?? p.name, kind });
      return p.face ? `${what} (${p.face.isHidden ? 'hidden from the others' : 'face up'})` : what;
    });
  const n = (clearing.warriors[seat] ?? 0) - champions.length;
  return [
    ...champions.map((name) => names.pieces({ seat, kind: 'warrior', name, count: 1 })),
    ...(n > 0 ? [warriors(n)] : []),
    ...own('building', clearing.buildings),
    ...own('token', clearing.tokens),
  ];
}

/** "2 building slots, 1 free, 1 under a ruin" */
export function slotText({ slots, buildings, ruin, ruinItems, underRuin }: ClearingView): string {
  const free = slots - buildings.length - (ruin ? 1 : 0);
  const known = underRuin?.length
    ? ` (you have seen ${underRuin.map((x) => `a ${x}`).join(' and ')} there)`
    : '';
  const items = ruinItems ? ` with ${count(ruinItems, 'item')}` : '';
  return `${count(slots, 'building slot')}, ${free} free${ruin ? `, 1 under a ruin${items}${known}` : ''}`;
}

/** The outline of a clearing. */
function Ground({ id, grow = 0, ...props }: { id: ClearingId; grow?: number } & SVGProps<SVGPathElement>) {
  return <path d={clearingRim(id, grow)} {...props} />;
}

/** The colour of what can be used, or ink for what was chosen, around white: it shows on every ground. */
function Highlight({ id, pulsing }: { id: ClearingId; pulsing: boolean }) {
  return (
    <>
      <Ground
        id={id}
        grow={12}
        className={pulsing ? 'legal-ring' : ''}
        fill={pulsing ? 'var(--color-can)' : '#1c1c1c'}
      />
      <Ground id={id} grow={7} fill="#ffffff" />
    </>
  );
}

/** What is printed in an empty slot, but faint: only pieces are in full colour. */
const House = () => (
  <g
    stroke="var(--color-slot)"
    strokeOpacity={0.55}
    strokeWidth={1.5}
    strokeLinejoin="round"
    fill="none"
    pointerEvents="none"
  >
    <path d="M-12-1L-7-10H7L12-1z" fill="var(--color-slot)" fillOpacity={0.22} />
    <path d="M-9-1V10H9V-1M-9-1L0 10L9-1M0-1V10" />
  </g>
);

/** Buildings fill the slots from the left. A ruin is in the last one, so that nothing moves when it goes. */
function Slots({
  clearing: { id, slots, buildings, ruin, ruinItems = 0, underRuin },
  view,
}: {
  clearing: ClearingView;
  view: PlayerView;
}) {
  const tree = treetopIn(view, id);
  const inside = inSlots({ slots, buildings, ruin }, tree);
  const spots = slotSpots(slots);
  const top = tree && spots.at(-1);
  const list = spots.map(({ x, y }, i) => {
    const building = inside[i];
    const isRuin = building === undefined && ruin && i === slots - (tree ? 2 : 1);
    return (
      <g key={x} {...(!building && about(isRuin ? `ruin:${id}` : 'slot'))} transform={`translate(${x} ${y})`}>
        <rect
          x={-SLOT / 2}
          y={-SLOT / 2}
          width={SLOT}
          height={SLOT}
          rx={5}
          fill="var(--color-slot)"
          fillOpacity={0.16}
          stroke={isRuin ? 'none' : 'var(--color-slot)'}
          strokeOpacity={0.6}
          strokeWidth={2}
          strokeDasharray="6 4"
        />
        <g transform={`scale(${SLOT / 34})`}>
          {!isRuin && !building && <House />}
          {isRuin && <Ruin items={ruinItems} seen={underRuin} />}
        </g>
        {building && (
          <Foe seat={building.seat} at={clearingThing(id)} shape="square">
            <g
              {...about(
                thingOf({ type: 'piece', seat: building.seat, kind: 'building', name: building.name }),
              )}
            >
              <PieceShape
                kind="building"
                name={building.name}
                faction={factionAt(view, building.seat)}
                size={SLOT + 1}
              />
            </g>
            {building.activated && <Activated from={SLOT / 2} />}
          </Foe>
        )}
      </g>
    );
  });
  return (
    <>
      {top && (
        <image
          {...reads(landmarkCard('treetop'))}
          data-landmark="treetop"
          href={landmarkArt('treetop')}
          // Its frame is around the slot.
          x={top.x - 47 - EDGE}
          y={top.y - 28 - EDGE}
          width={86 + 2 * EDGE}
          height={76 + 2 * EDGE}
        />
      )}
      {list}
    </>
  );
}

/** The slot of the Elder Treetop is the last one, and a ruin is in the one before it. */
type Tree = { building: PlayerView['treetop'] } | null;
const treetopIn = (view: PlayerView, id: ClearingId): Tree =>
  view.terrain?.landmarks?.some((x) => x.id === 'treetop' && x.at === id) ? { building: view.treetop } : null;
/** What is in each slot. Undefined for one that is empty or has a ruin. */
function inSlots({ slots, buildings }: Pick<ClearingView, 'slots' | 'buildings' | 'ruin'>, tree: Tree) {
  const inTree = tree?.building;
  if (!inTree) return Array.from({ length: slots }, (_, i) => buildings[i]);
  const top = buildings.findLastIndex((b) => b.seat === inTree.seat && b.name === inTree.name);
  const others = buildings.filter((_, i) => i !== top);
  return Array.from({ length: slots }, (_, i) => (i === slots - 1 ? buildings[top] : others[i]));
}

/** One for each player, because it is one battle: on their figures, or else on a building or token. */
function FoeBadges({
  clearing: { id, warriors, slots, buildings, ruin, tokens },
  tree,
  armies,
  pawns,
}: {
  clearing: ClearingView;
  tree: Tree;
  armies: Seat[];
  pawns: Seat[];
}) {
  const figures = [...new Set([...armies.filter((seat) => warriors[seat]), ...pawns])];
  const inside = inSlots({ slots, buildings, ruin }, tree);
  const all = [
    ...figures.map((seat) => ({ seat, ...spotFor(seat, armies) })),
    ...slotSpots(slots).flatMap((at, i) => (inside[i] ? [{ seat: inside[i].seat, ...at }] : [])),
    ...tokenSpots(grouped(tokens)).flatMap((at, i) => {
      const token = grouped(tokens)[i];
      return token ? [{ seat: token.seat, ...at }] : [];
    }),
  ];
  const first = all.filter(({ seat }, i) => all.findIndex((x) => x.seat === seat) === i);
  return first.map(({ seat, x, y }) => (
    <g key={seat} transform={`translate(${x} ${y})`}>
      <FoeBadge seat={seat} at={clearingThing(id)} />
    </g>
  ));
}

function Tokens({ clearing, view }: { clearing: ClearingView; view: PlayerView }) {
  const tokens = grouped(clearing.tokens);
  return tokenSpots(tokens).map(({ x, y }, i) => {
    const token = tokens[i];
    return (
      token && (
        <g
          key={`${token.seat}:${token.name}`}
          {...about(
            thingOf({ type: 'piece', seat: token.seat, kind: 'token', name: token.face?.name ?? token.name }),
          )}
          transform={`translate(${x} ${y})`}
        >
          <Foe seat={token.seat} at={clearingThing(clearing.id)} shape="round">
            <MovableToken
              thing={thingOf({ type: 'piece', seat: token.seat, kind: 'token', name: token.name })}
              at={clearingThing(clearing.id)}
              size={TOKEN}
            >
              <Stack count={token.count}>
                <PieceShape
                  kind="token"
                  name={token.name}
                  faction={factionAt(view, token.seat)}
                  size={TOKEN}
                />
              </Stack>
              <TokenAsked seat={token.seat} name={token.name} at={clearing.id}>
                <PieceShape
                  kind="token"
                  name={token.face?.name ?? token.name}
                  faction={factionAt(view, token.seat)}
                  isFaceDown={token.face?.isHidden ?? false}
                  size={TOKEN}
                />
              </TokenAsked>
            </MovableToken>
            <CardSpot {...token} faction={factionAt(view, token.seat)} />
            {clearing.tokens.some((t) => t.activated && t.seat === token.seat && t.name === token.name) && (
              <Activated from={TOKEN / 2 - 3} />
            )}
            <CostRing {...token} at={clearingThing(clearing.id)} />
            {token.count > 1 && (
              // In the colour of the token, unlike the numbers of warriors.
              <g transform={`translate(${TOKEN / 2 + 9} 4)`}>
                <CountPill
                  n={token.count}
                  color={`var(--color-tile-${factionUi(factionAt(view, token.seat)).color})`}
                  ink={`var(--color-on-tile-${factionUi(factionAt(view, token.seat)).color})`}
                />
              </g>
            )}
          </Foe>
        </g>
      )
    );
  });
}

/** A tick on the corner of a piece that crafted this turn, as on what is done in a Decree (Law 4.1.1). */
const Activated = ({ from }: { from: number }) => (
  <g transform={`translate(${from} ${-from})`} data-activated="">
    <title>Already crafted this turn</title>
    <circle r={9} fill="#1c1c1c" stroke="#ffffff" strokeWidth={2} />
    <path d="M-4 0l3 3 5-6" fill="none" stroke="#ffffff" strokeWidth={2.5} strokeLinecap="round" />
  </g>
);

/** Where a card can be put on a piece of your own, such as the keep for Field Hospitals. */
function CardSpot({ name, faction }: { name: string; faction: string }) {
  const drop = useDrop(actionSpot(factionUi(faction).pieces[name]?.takesCardFor ?? 'none'));
  const dropping = drop['data-dropping'];
  return (
    <g {...drop}>
      <circle
        r={TOKEN / 2 + (dropping ? 9 : 0)}
        fill="transparent"
        // It lies over the token, which may have to be picked up itself.
        pointerEvents={dropping ? undefined : 'none'}
        stroke={dropping ? '#1c1c1c' : 'none'}
        strokeWidth={dropping === 'over' ? 8 : 5}
      />
    </g>
  );
}

/** Around pieces that the choice in progress will use up. */
function CostRing({ seat, name, at }: { seat: Seat; name: string; at: string }) {
  const isCost = useIsCost(thingOf({ type: 'piece', seat, kind: 'token', name }), at);
  return isCost ? (
    <g fill="none" data-cost="">
      <circle r={TOKEN / 2 + 5} stroke="#ffffff" strokeWidth={9} />
      <circle r={TOKEN / 2 + 5} stroke="#1c1c1c" strokeWidth={5} />
    </g>
  ) : null;
}

const ORDINAL: Record<number, string> = { 1: '1st', 2: '2nd', 3: '3rd' };
/**
 * Law of Rootbotics 3.1. An ordinal, or it could be taken for the clearing's own number. On the upper rim, between that
 * and the ruler's shield: below, the score track, the Burrow or a building could hide it.
 */
const PriorityMarker = ({ n }: { n: number }) => (
  <g transform={`translate(30 ${TOP})`} data-priority={n} pointerEvents="none">
    <rect x={-29} y={-17} width={58} height={34} rx={17} fill="#fffdf8" stroke="#1c1c1c" strokeWidth={3.5} />
    <text textAnchor="middle" dominantBaseline="central" fontSize={23} fontWeight={700} fill="#1c1c1c">
      {ORDINAL[n] ?? `${n}th`}
    </text>
  </g>
);

/** How many of the pieces here are part of the choice in progress. */
function Amount({ value, max }: { value: number; max: number }) {
  return (
    <g transform={`translate(0 ${-TOP + 2})`}>
      <rect
        x={-38}
        y={-15}
        width={76}
        height={30}
        rx={15}
        fill={value > 0 ? 'var(--color-ink)' : 'var(--color-panel)'}
        stroke="var(--color-ink)"
        strokeWidth={3}
      />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={19}
        fontWeight={700}
        fill={value > 0 ? 'var(--color-panel)' : 'var(--color-ink)'}
      >
        {value} of {max}
      </text>
    </g>
  );
}

/** A broken wall on a grey tile, as thick as a building. */
function Ruin({ items, seen = [] }: { items: number; seen?: Item[] }) {
  return (
    <g strokeLinejoin="round" data-ruin-items={items}>
      <rect x={-17} y={-14} width={34} height={34} rx={5} fill="#4d4a45" />
      <rect x={-17} y={-17} width={34} height={34} rx={5} fill="#c9c4b8" stroke="#fff" strokeWidth={2} />
      <g fill="#55514b" stroke="#c9c4b8" strokeWidth={1.5}>
        <path d="M-13 13v-22l4-3 4 4v6l5-2 4 5 4-1 5 6v7z" />
        <path d="M-13 5h12M-7 5v8M-13-3h8M-1 5v-5M3 13v-8h6M-1 9h14" fill="none" />
      </g>
      {/* What is left to find sticks out below: face down, except for whoever has seen it. */}
      {Array.from({ length: items }, (_, i) => {
        const item = seen[i];
        const size = item ? 22 : 16;
        const x = (i - (items - 1) / 2) * (size + 2);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: they are all alike
          <g key={i} transform={`translate(${x} ${item ? 14 : 17})`}>
            <rect
              x={-size / 2}
              y={-size / 2}
              width={size}
              height={size}
              rx={3}
              fill="#2f2c28"
              stroke="#fff"
              strokeWidth={1.5}
            />
            {item ? (
              <image href={itemArt(item)} x={-9.5} y={-9.5} width={19} height={19} />
            ) : (
              <text y={4.5} textAnchor="middle" fontSize={13} fontWeight={700} fill="#fff">
                ?
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** The suit that a clearing has instead of its own, or null. */
const covering = ({ suit, suits }: ClearingView): ClearingSuit | null =>
  suits && !suits.includes(suit) ? (suits[0] ?? null) : null;

const labelWidth = (number: string) => 43 + number.length * 14;
/** What else it counts as, beside its name. Its name stays as printed, because that says which clearing it is. */
function OtherSuits({ clearing: { id, suit, suits = [] } }: { clearing: ClearingView }) {
  return suits
    .filter((other) => other !== suit)
    .map((other, i) => (
      <g
        key={other}
        data-counts-as={other}
        transform={`translate(${LEFT - 4 + labelWidth(clearingNumber(id)) + 15 + i * 30} ${TOP})`}
      >
        <circle r={LABEL_HEIGHT / 2} fill={`var(--color-suit-${other})`} stroke="#1c1c1c" strokeWidth={2} />
        <path d={suitPath(other)} transform="translate(-12 -12)" fill={`var(--color-on-${other})`} />
      </g>
    ));
}

function SuitLabel({ place: { id, suit }, isCovered }: { place: Place; isCovered: boolean }) {
  const number = clearingNumber(id);
  return (
    <g transform={`translate(${LEFT - 4} ${TOP})`} fill={`var(--color-on-${suit})`}>
      <rect
        y={-LABEL_HEIGHT / 2}
        width={labelWidth(number)}
        height={LABEL_HEIGHT}
        rx={LABEL_HEIGHT / 2}
        fill={`var(--color-suit-${suit})`}
        stroke="#1c1c1c"
        strokeWidth={2}
      />
      <path d={suitPath(suit)} transform="translate(8 -12) scale(1)" opacity={isCovered ? 0.45 : 1} />
      {isCovered && <path d="M7 12L33-12" stroke="#1c1c1c" strokeWidth={3.5} strokeLinecap="round" />}
      <text
        x={36}
        dominantBaseline="central"
        fontSize={24}
        fontWeight={700}
        textLength={number.length * 14}
        lengthAdjust="spacingAndGlyphs"
      >
        {number}
      </text>
    </g>
  );
}

const STAR = 'M0-9.5l2.8 6 6.5.8-4.8 4.5 1.3 6.5-5.8-3.2-5.8 3.2 1.3-6.5-4.8-4.5 6.5-.8z';
const SHIELD = 'M-14-11h28v15q0 9-14 15q-14-6-14-15z';
/** A shield with the ruler's figure under a crown, which nobody can take for one of their warriors. A star if it is about to win them the game. */
export function RulerShield({ faction, winsBy }: { faction: string; winsBy?: boolean | undefined }) {
  const color = `var(--color-player-${factionUi(faction).color})`;
  return (
    <g strokeLinejoin="round">
      <path d={SHIELD} fill="#1c1c1c" stroke="#1c1c1c" strokeWidth={6.5} />
      <path d={SHIELD} fill="#fff8ea" stroke={color} strokeWidth={3.5} />
      <g transform="translate(0 2) scale(10)">
        <FigureShape faction={faction} />
      </g>
      {winsBy ? (
        <g transform="translate(0 -17)" data-wins="">
          <circle r={12} fill="#1c1c1c" stroke="#fffdf8" strokeWidth={1.5} />
          <path d={STAR} fill="var(--color-near-win)" />
        </g>
      ) : (
        <path d={CROWN} transform="translate(0 -14)" fill={color} stroke="#1c1c1c" strokeWidth={1.2} />
      )}
    </g>
  );
}

/** Law 26.6.2. */
export const isScorchedIn = (view: PlayerView, id: ClearingId): boolean => !!view.scorched?.includes(id);
/** The Scoundrel's torch on the rim, on its item tile. */
const Torch = () => (
  <g transform={`translate(${LEFT + 12} ${-TOP - 4})`} data-scorched="">
    <title>Burned down: nothing can be placed or moved here (Law 26.6.2)</title>
    <rect x={-17} y={-17} width={34} height={34} rx={6} fill="#fffdf8" stroke="#1c1c1c" strokeWidth={3} />
    <image href={itemArt('torch')} x={-14} y={-14} width={28} height={28} />
  </g>
);

/** Crossed swords on the rim, where they cover neither pieces nor labels. */
function BattleMarker() {
  return (
    <g transform={`translate(${-LEFT - 8} ${-TOP - 2})`}>
      <Swords r={20} fill="#1c1c1c" />
    </g>
  );
}
