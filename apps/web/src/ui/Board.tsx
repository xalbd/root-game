import type { ClearingId, ClearingView, MapInfo, PlayerView } from '@root/engine';
import type { KeyboardEvent } from 'react';
import type { Marks } from '../lib/choose.ts';
import { factionLook, type Names, warriors } from '../lib/names.ts';
import { between, CLEARING_RADIUS, pointOf, spotFor, trees, viewBox } from './boardGeometry.ts';
import { shapePath, suitName, suitPath } from './icons.tsx';
import { Piece } from './PlayerMark.tsx';

interface Props {
  map: MapInfo;
  view: PlayerView;
  names: Names;
  marks: Marks;
  battleAt: ClearingId | null;
  /** False when there is nothing for this viewer to choose. */
  active: boolean;
  onClearing: (id: ClearingId) => void;
}

export function Board({ map, view, names, marks, battleAt, active, onClearing }: Props) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset can't hold SVG content
    <svg
      viewBox={viewBox(map)}
      role="group"
      aria-label="Map"
      className="size-full rounded-lg bg-forest select-none"
    >
      <g fill="var(--color-tree)">
        {trees(map).map(({ x, y }) => (
          <path key={`${x},${y}`} d={`M${x} ${y - 17}l12 22h-24zM${x - 2.5} ${y + 5}h5v6h-5z`} />
        ))}
      </g>
      <Paths map={map} />
      {marks.from && marks.to && <Arrow map={map} from={marks.from} to={marks.to} />}
      {view.clearings.map((c) => (
        <Clearing
          key={c.id}
          clearing={c}
          at={pointOf(map, c.id)}
          view={view}
          names={names}
          legal={marks.legal.has(c.id)}
          chosen={c.id === marks.from || c.id === marks.to || c.id === marks.look}
          battle={c.id === battleAt}
          active={active}
          onChoose={() => onClearing(c.id)}
        />
      ))}
    </svg>
  );
}

function Paths({ map }: { map: MapInfo }) {
  const lines = map.paths.map(([a, b]) => {
    const [p, q] = [pointOf(map, a), pointOf(map, b)];
    return { key: `${a}-${b}`, x1: p.x, y1: p.y, x2: q.x, y2: q.y };
  });
  return (
    <g strokeLinecap="round">
      {lines.map(({ key, ...line }) => (
        <line key={key} {...line} stroke="var(--color-path-edge)" strokeWidth={24} />
      ))}
      {lines.map(({ key, ...line }) => (
        <line key={key} {...line} stroke="var(--color-path)" strokeWidth={18} />
      ))}
    </g>
  );
}

function Arrow({ map, from, to }: { map: MapInfo; from: ClearingId; to: ClearingId }) {
  const [a, b] = between(pointOf(map, from), pointOf(map, to));
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return (
    <g stroke="var(--color-ink)" fill="var(--color-ink)">
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={7} />
      <path d="M2 0l-24-15v30z" transform={`translate(${b.x} ${b.y}) rotate(${angle})`} stroke="none" />
    </g>
  );
}

interface ClearingProps {
  clearing: ClearingView;
  at: { x: number; y: number };
  view: PlayerView;
  names: Names;
  legal: boolean;
  chosen: boolean;
  battle: boolean;
  active: boolean;
  onChoose: () => void;
}

function Clearing({ clearing, at, view, names, legal, chosen, battle, active, onChoose }: ClearingProps) {
  const present = view.seats.filter(({ seat }) => (clearing.warriors[seat] ?? 0) > 0);
  const label = [
    names.clearing(clearing.id),
    present.length
      ? present.map(({ seat }) => `${names.seat(seat)}: ${warriors(clearing.warriors[seat] ?? 0)}`).join(', ')
      : 'no warriors',
    clearing.ruler === null ? 'no one rules' : `${names.seat(clearing.ruler)} rules`,
    battle && 'battle here now',
    legal && 'you can choose this',
    chosen && 'chosen',
  ]
    .filter(Boolean)
    .join('. ');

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
      <circle
        r={CLEARING_RADIUS + 13}
        className="opacity-0 group-focus-visible:opacity-100"
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth={5}
        strokeDasharray="12 7"
      />
      <circle
        r={CLEARING_RADIUS}
        fill={`var(--color-ground-${clearing.suit})`}
        stroke="var(--color-path-edge)"
        strokeWidth={4}
      />
      {(legal || chosen || battle) && <Highlight pulsing={legal} />}
      {view.seats.map(({ seat, faction }) => {
        const n = clearing.warriors[seat] ?? 0;
        const { x, y } = spotFor(seat);
        return (
          <g
            key={seat}
            className="piece"
            transform={`translate(${x} ${y})`}
            opacity={n > 0 ? 1 : 0}
            fontSize={30}
          >
            <Piece faction={faction} label={n > 0 ? String(n) : ''} size={28} />
          </g>
        );
      })}
      <SuitLabel suit={clearing.suit} />
      <Ruler clearing={clearing} view={view} />
      {battle && <BattleMarker />}
    </g>
  );
}

/** Ink around white, so that it shows on every ground in light and dark. */
function Highlight({ pulsing }: { pulsing: boolean }) {
  return (
    <g fill="none" className={pulsing ? 'legal-ring' : ''}>
      <circle r={CLEARING_RADIUS + 2} stroke="#1c1c1c" strokeWidth={13} />
      <circle
        r={CLEARING_RADIUS + 2}
        stroke="#ffffff"
        strokeWidth={7}
        pathLength={100}
        strokeDasharray={pulsing ? '4 1' : undefined}
      />
    </g>
  );
}

function SuitLabel({ suit }: { suit: ClearingView['suit'] }) {
  return (
    <g transform={`translate(0 ${-CLEARING_RADIUS})`} fill={`var(--color-on-${suit})`}>
      <rect
        x={-63}
        y={-18}
        width={126}
        height={36}
        rx={18}
        fill={`var(--color-suit-${suit})`}
        stroke="#1c1c1c"
        strokeWidth={2}
      />
      <path d={suitPath(suit)} transform="translate(-54 -12)" />
      <text x={14} textAnchor="middle" dominantBaseline="central" fontSize={23} fontWeight={700}>
        {suitName(suit)}
      </text>
    </g>
  );
}

function Ruler({ clearing: { ruler }, view }: { clearing: ClearingView; view: PlayerView }) {
  const faction = view.seats.find((s) => s.seat === ruler)?.faction;
  const look = faction ? factionLook(faction) : null;
  const width = look ? 144 : 160;
  return (
    <g transform={`translate(0 ${CLEARING_RADIUS})`}>
      <rect
        x={-width / 2}
        y={-17}
        width={width}
        height={34}
        rx={7}
        fill="var(--color-panel)"
        stroke="var(--color-ink)"
        strokeWidth={2}
      />
      {look && (
        <path
          d={shapePath(look.shape)}
          transform="translate(-52 0) scale(12)"
          fill={`var(--color-player-${look.color})`}
          stroke="var(--color-ink)"
          strokeWidth={0.12}
        />
      )}
      <text
        x={look ? 14 : 0}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={22}
        fontWeight={look ? 700 : 400}
        fill="var(--color-ink)"
      >
        {look ? `${look.code} rules` : 'No one rules'}
      </text>
    </g>
  );
}

/** Crossed swords on the rim, where they cover neither pieces nor labels. */
function BattleMarker() {
  const sword = 'M-1.8 7v-16l1.8-4 1.8 4v16h3.7v3h-3.7v5h-3.6v-5h-3.7v-3z';
  return (
    <g transform={`translate(${CLEARING_RADIUS} 0)`}>
      <circle r={24} fill="var(--color-ink)" stroke="var(--color-panel)" strokeWidth={3} />
      <g fill="var(--color-panel)">
        <path d={sword} transform="rotate(45)" />
        <path d={sword} transform="rotate(-45)" />
      </g>
    </g>
  );
}
