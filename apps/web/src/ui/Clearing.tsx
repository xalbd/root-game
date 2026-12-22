import type { ClearingId, ClearingView, MapInfo, PlayerView, Seat } from '@root/engine';
import type { KeyboardEvent, SVGProps } from 'react';
import { factionUi } from '../factions/index.ts';
import { clearingThing, thingOf } from '../lib/choose.ts';
import { actionSpot } from '../lib/drop.ts';
import { clearingNumber, count, type Names, suitName, warriors } from '../lib/names.ts';
import {
  CLEARING,
  clearingRim,
  LABEL_HEIGHT,
  type Point,
  SLOT,
  slotSpots,
  spotFor,
  TOKEN,
  tokenSpots,
} from './boardGeometry.ts';
import { CROWN, suitPath } from './icons.tsx';
import { Foe, MovablePawn, MovableWarriors, Stack } from './Movable.tsx';
import { PieceShape } from './PieceIcon.tsx';
import { FigureShape } from './PlayerMark.tsx';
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
  chosen: boolean;
  battle: boolean;
  /** How much of what is being chosen comes from here. */
  amount: { value: number; max: number } | undefined;
  active: boolean;
  onChoose: () => void;
}

const [LEFT, TOP] = [-CLEARING.width / 2, -CLEARING.height / 2];

export function Clearing({
  clearing,
  place,
  at,
  view,
  names,
  legal,
  chosen,
  battle,
  amount,
  active,
  onChoose,
}: Props) {
  const thing = clearingThing(clearing.id);
  const drop = useDrop(thing);
  const dropping = drop['data-dropping'];
  const pawns = pawnsAt(view, clearing.id);
  const present = view.seats.flatMap(({ seat }) => {
    const pieces = piecesOf(clearing, seat, names);
    if (pawns.includes(seat)) pieces.push('their pawn');
    return pieces.length > 0 ? [`${names.seat(seat)}: ${pieces.join(', ')}`] : [];
  });
  const label = [
    names.clearing(clearing.id),
    present.length ? present.join('. ') : 'no pieces',
    clearing.ruler === null ? 'no one rules' : `${names.seat(clearing.ruler)} rules`,
    slotText(clearing),
    battle && 'battle here now',
    legal && 'you can choose this',
    chosen && 'chosen',
    amount && `${amount.value} of ${amount.max} taken from here`,
  ]
    .filter(Boolean)
    .join('. ');
  const ruler = view.seats.find((s) => s.seat === clearing.ruler);
  const rulerLook = ruler && factionUi(ruler.faction);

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
      <Ground
        id={clearing.id}
        fill={`var(--color-ground-${clearing.suit})`}
        stroke={rulerLook ? `var(--color-player-${rulerLook.color})` : 'var(--color-path-edge)'}
        strokeWidth={rulerLook ? 7 : 4}
      />
      {(legal || chosen || battle || dropping) && (
        <Highlight id={clearing.id} pulsing={dropping ? dropping === 'legal' : legal} />
      )}
      <Slots clearing={clearing} view={view} />
      {view.seats.map(({ seat, faction }) => {
        const n = clearing.warriors[seat] ?? 0;
        const { x, y } = spotFor(seat, view.seats.length);
        return (
          <g key={seat} className="piece" transform={`translate(${x} ${y})`} fontSize={21}>
            {n > 0 && (
              <Foe seat={seat} at={thing}>
                <MovableWarriors {...{ seat, faction }} at={thing} count={n} size={16.5} />
              </Foe>
            )}
          </g>
        );
      })}
      <Tokens clearing={clearing} pawns={pawns} view={view} />
      <SuitLabel place={place} />
      {ruler && <Ruler faction={ruler.faction} />}
      {battle && <BattleMarker />}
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

export const pawnsAt = (view: PlayerView, id: string): Seat[] =>
  view.seats.flatMap(({ seat }) => {
    const at = view.pawns[seat];
    return at?.at === 'clearing' && at.clearing === id ? [seat] : [];
  });

type Group = { seat: Seat; name: string; count: number };
/** Pieces of one kind and owner, which lie together. */
export const grouped = (pieces: { seat: Seat; name: string }[]): Group[] =>
  [...Map.groupBy(pieces, (p) => `${p.seat}:${p.name}`).values()].flatMap((list) =>
    list[0] ? [{ seat: list[0].seat, name: list[0].name, count: list.length }] : [],
  );

/** "4 warriors", "a sawmill", "3 wood" */
export function piecesOf(clearing: ClearingView, seat: Seat, names: Names): string[] {
  const own = (kind: 'building' | 'token', pieces: ClearingView['tokens']) =>
    grouped(pieces.filter((p) => p.seat === seat)).map((p) => names.pieces({ ...p, kind }));
  const n = clearing.warriors[seat] ?? 0;
  return [
    ...(n > 0 ? [warriors(n)] : []),
    ...own('building', clearing.buildings),
    ...own('token', clearing.tokens),
  ];
}

/** "2 building slots, 1 free, 1 under a ruin" */
export function slotText({ slots, buildings, ruin }: ClearingView): string {
  const free = slots - buildings.length - (ruin ? 1 : 0);
  return `${count(slots, 'building slot')}, ${free} free${ruin ? ', 1 under a ruin' : ''}`;
}

/** The outline of a clearing. */
function Ground({ id, grow = 0, ...props }: { id: ClearingId; grow?: number } & SVGProps<SVGPathElement>) {
  return <path d={clearingRim(id, grow)} {...props} />;
}

/** Ink around white, so that it shows on every ground in light and dark. */
function Highlight({ id, pulsing }: { id: ClearingId; pulsing: boolean }) {
  return (
    <g fill="none" className={pulsing ? 'legal-ring' : ''}>
      <Ground id={id} fill="none" stroke="#1c1c1c" strokeWidth={13} />
      <Ground
        id={id}
        fill="none"
        stroke="#ffffff"
        strokeWidth={7}
        pathLength={100}
        strokeDasharray={pulsing ? '4 1' : undefined}
      />
    </g>
  );
}

const factionAt = (view: PlayerView, seat: Seat) => view.seats.find((s) => s.seat === seat)?.faction ?? '';

/** Buildings fill the slots from the left. A ruin is in the last one, so that nothing moves when it goes. */
function Slots({
  clearing: { id, slots, buildings, ruin },
  view,
}: {
  clearing: ClearingView;
  view: PlayerView;
}) {
  return slotSpots(slots).map(({ x, y }, i) => {
    const building = buildings[i];
    const isRuin = ruin && i === slots - 1;
    return (
      <g key={x} transform={`translate(${x} ${y})`}>
        <rect
          x={-SLOT / 2}
          y={-SLOT / 2}
          width={SLOT}
          height={SLOT}
          rx={5}
          fill="var(--color-slot)"
          stroke="var(--color-edge)"
          strokeWidth={2.5}
          strokeDasharray={isRuin ? undefined : '6 4'}
        />
        {isRuin && <Ruin />}
        {building && (
          <Foe seat={building.seat} at={clearingThing(id)}>
            <PieceShape
              kind="building"
              name={building.name}
              faction={factionAt(view, building.seat)}
              size={SLOT + 1}
            />
          </Foe>
        )}
      </g>
    );
  });
}

function Tokens({ clearing, pawns, view }: { clearing: ClearingView; pawns: Seat[]; view: PlayerView }) {
  const tokens = grouped(clearing.tokens);
  const spots = tokenSpots([...tokens, ...pawns.map(() => ({ count: 1 }))]);
  return spots.map(({ x, y }, i) => {
    const token = tokens[i];
    const pawn = pawns[i - tokens.length];
    return (
      <g key={token ? `${token.seat}:${token.name}` : `pawn ${pawn}`} transform={`translate(${x} ${y})`}>
        {token && (
          <Foe seat={token.seat} at={clearingThing(clearing.id)}>
            <Stack count={token.count}>
              <PieceShape kind="token" name={token.name} faction={factionAt(view, token.seat)} size={TOKEN} />
            </Stack>
            <PieceShape kind="token" name={token.name} faction={factionAt(view, token.seat)} size={TOKEN} />
            <CardSpot {...token} faction={factionAt(view, token.seat)} />
            <CostRing {...token} at={clearingThing(clearing.id)} />
            {token.count > 1 && (
              <text
                x={TOKEN / 2 + 2 + (token.count > 2 ? 7 : 3.5)}
                dominantBaseline="central"
                fontSize={20}
                fontWeight={700}
                fill="var(--color-ink)"
              >
                {token.count}
              </text>
            )}
          </Foe>
        )}
        {pawn !== undefined && (
          <Foe seat={pawn} at={clearingThing(clearing.id)}>
            <MovablePawn
              seat={pawn}
              faction={factionAt(view, pawn)}
              at={clearingThing(clearing.id)}
              size={12.5}
            />
          </Foe>
        )}
      </g>
    );
  });
}

/** Where a card can be put on a piece of your own, such as the keep for Field Hospitals. */
function CardSpot({ name, faction }: { name: string; faction: string }) {
  const drop = useDrop(actionSpot(factionUi(faction).pieces[name]?.takesCardFor ?? 'none'));
  const dropping = drop['data-dropping'];
  return (
    <g {...drop}>
      <circle
        r={TOKEN / 2 + (dropping ? 9 : 0)}
        fill="transparent"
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

/** A broken wall. */
function Ruin() {
  return (
    <g fill="var(--color-ruin)" stroke="var(--color-panel)" strokeWidth={1.5} strokeLinejoin="round">
      <path d="M-13 13v-22l4-3 4 4v6l5-2 4 5 4-1 5 6v7z" />
      <path d="M-13 5h12M-7 5v8M-13-3h8M-1 5v-5M3 13v-8h6M-1 9h14" fill="none" />
    </g>
  );
}

/** Width of each suit's name in the label. Text is set to exactly this, whatever font the device has. */
const NAME_WIDTH = { fox: 36, rabbit: 63, mouse: 66 };

function SuitLabel({ place: { id, suit } }: { place: Place }) {
  const number = clearingNumber(id);
  const textWidth = NAME_WIDTH[suit] + 5 + number.length * 12;
  return (
    <g transform={`translate(${LEFT} ${TOP})`} fill={`var(--color-on-${suit})`}>
      <rect
        y={-LABEL_HEIGHT / 2}
        width={textWidth + 36}
        height={LABEL_HEIGHT}
        rx={LABEL_HEIGHT / 2}
        fill={`var(--color-suit-${suit})`}
        stroke="#1c1c1c"
        strokeWidth={2}
      />
      <path d={suitPath(suit)} transform="translate(7 -9.5) scale(.8)" />
      <text
        x={28}
        dominantBaseline="central"
        fontSize={20}
        fontWeight={700}
        textLength={textWidth}
        lengthAdjust="spacingAndGlyphs"
      >
        {suitName(suit)} {number}
      </text>
    </g>
  );
}

/** A shield with the ruler's figure under a crown, which nobody can take for one of their warriors. */
function Ruler({ faction }: { faction: string }) {
  const color = `var(--color-player-${factionUi(faction).color})`;
  return (
    <g transform={`translate(${-LEFT - 16} ${TOP - 1})`} strokeLinejoin="round">
      <path d="M-14-11h28v15q0 9-14 15q-14-6-14-15z" fill="#fff8ea" stroke={color} strokeWidth={3.5} />
      <g transform="translate(0 2) scale(10)">
        <FigureShape faction={faction} />
      </g>
      <path d={CROWN} transform="translate(0 -14)" fill={color} stroke="#fff8ea" strokeWidth={1.5} />
    </g>
  );
}

/** Crossed swords on the rim, where they cover neither pieces nor labels. */
function BattleMarker() {
  const sword = 'M-1.8 7v-16l1.8-4 1.8 4v16h3.7v3h-3.7v5h-3.6v-5h-3.7v-3z';
  return (
    <g transform={`translate(${-LEFT - 8} ${-TOP - 2})`}>
      <circle r={20} fill="var(--color-ink)" stroke="var(--color-panel)" strokeWidth={3} />
      <g fill="var(--color-panel)">
        <path d={sword} transform="rotate(45) scale(.85)" />
        <path d={sword} transform="rotate(-45) scale(.85)" />
      </g>
    </g>
  );
}
