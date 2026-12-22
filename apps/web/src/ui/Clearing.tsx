import type { ClearingView, MapInfo, PlayerView } from '@root/engine';
import type { KeyboardEvent, SVGProps } from 'react';
import { clearingNumber, count, factionLook, type Names, suitName, warriors } from '../lib/names.ts';
import { CLEARING, LABEL_HEIGHT, type Point, SLOT, slotSpots, spotFor } from './boardGeometry.ts';
import { CROWN, shapePath, suitPath } from './icons.tsx';
import { Piece } from './PlayerMark.tsx';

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
  active,
  onChoose,
}: Props) {
  const present = view.seats.filter(({ seat }) => (clearing.warriors[seat] ?? 0) > 0);
  const label = [
    names.clearing(clearing.id),
    present.length
      ? present.map(({ seat }) => `${names.seat(seat)}: ${warriors(clearing.warriors[seat] ?? 0)}`).join(', ')
      : 'no warriors',
    clearing.ruler === null ? 'no one rules' : `${names.seat(clearing.ruler)} rules`,
    slotText(place),
    battle && 'battle here now',
    legal && 'you can choose this',
    chosen && 'chosen',
  ]
    .filter(Boolean)
    .join('. ');
  const ruler = view.seats.find((s) => s.seat === clearing.ruler);
  const rulerLook = ruler && factionLook(ruler.faction);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onChoose();
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: an HTML button can't be placed inside SVG
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-disabled={!active}
      transform={`translate(${at.x} ${at.y})`}
      className={`outline-none group ${active ? 'cursor-pointer' : ''}`}
      onClick={onChoose}
      onKeyDown={onKeyDown}
    >
      <Ground
        fill={`var(--color-ground-${clearing.suit})`}
        stroke={rulerLook ? `var(--color-player-${rulerLook.color})` : 'var(--color-path-edge)'}
        strokeWidth={rulerLook ? 7 : 4}
      />
      {(legal || chosen || battle) && <Highlight pulsing={legal} />}
      <Slots place={place} />
      {view.seats.map(({ seat, faction }) => {
        const n = clearing.warriors[seat] ?? 0;
        const { x, y } = spotFor(seat, view.seats.length);
        return (
          <g
            key={seat}
            className="piece"
            transform={`translate(${x} ${y})`}
            opacity={n > 0 ? 1 : 0}
            fontSize={21}
          >
            <Piece faction={faction} label={n > 0 ? String(n) : ''} size={16} />
          </g>
        );
      })}
      <SuitLabel place={place} />
      {ruler && <Ruler faction={ruler.faction} />}
      {battle && <BattleMarker />}
      <Ground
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

/** "2 building slots, 1 under a ruin" */
export function slotText({ slots, ruin }: Place): string {
  return count(slots, 'building slot') + (ruin ? ', 1 under a ruin' : '');
}

/** The outline of a clearing. When it grows, it makes room for the label on top as well. */
function Ground({ grow = 0, ...props }: { grow?: number } & SVGProps<SVGRectElement>) {
  const label = grow ? LABEL_HEIGHT / 2 - 4 : 0;
  return (
    <rect
      x={LEFT - grow}
      y={TOP - grow - label}
      width={CLEARING.width + 2 * grow}
      height={CLEARING.height + 2 * grow + label}
      rx={CLEARING.corner + grow / 2}
      {...props}
    />
  );
}

/** Ink around white, so that it shows on every ground in light and dark. */
function Highlight({ pulsing }: { pulsing: boolean }) {
  return (
    <g fill="none" className={pulsing ? 'legal-ring' : ''}>
      <Ground fill="none" stroke="#1c1c1c" strokeWidth={13} />
      <Ground
        fill="none"
        stroke="#ffffff"
        strokeWidth={7}
        pathLength={100}
        strokeDasharray={pulsing ? '4 1' : undefined}
      />
    </g>
  );
}

function Slots({ place }: { place: Place }) {
  return slotSpots(place.slots).map(({ x, y }, i) => (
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
        strokeDasharray={place.ruin && i === 0 ? undefined : '6 4'}
      />
      {place.ruin && i === 0 && <Ruin />}
    </g>
  ));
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

/** A crown on the ruler's own shape and colour. */
function Ruler({ faction }: { faction: string }) {
  const { shape, color } = factionLook(faction);
  return (
    <g transform={`translate(${-LEFT - 14} ${TOP})`}>
      <path
        d={shapePath(shape)}
        transform="scale(17)"
        fill={`var(--color-player-${color})`}
        stroke="var(--color-panel)"
        strokeWidth={0.2}
      />
      <path
        d={CROWN}
        transform={`translate(0 ${shape === 'triangle' ? 4 : 0})`}
        fill={`var(--color-on-${color})`}
      />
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
