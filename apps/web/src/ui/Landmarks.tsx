import { type ClearingId, getLandmark, type LandmarkId, type MapInfo, type PlayerView } from '@root/engine';
import type { KeyboardEvent } from 'react';
import { cardBackArt, landmarkArt, landmarkCard } from '../lib/art.ts';
import { thingOf } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import { CLEARING, type Layout, type Point } from './boardGeometry.ts';
import { landing } from './boardWater.ts';
import { reads } from './CardZoom.tsx';
import { useDrop } from './useDrag.ts';

const SIZES: Record<LandmarkId, { width: number; height: number }> = {
  ferry: { width: 60, height: 45 },
  tower: { width: 35, height: 58 },
  lostcity: { width: 68, height: 46 },
  blackmarket: { width: 60, height: 46 },
  legendaryforge: { width: 62, height: 43 },
  mousehold: { width: 70, height: 45 },
  foxburrow: { width: 72, height: 44 },
  rabbittown: { width: 70, height: 47 },
};
/** How far a piece overlaps the rim of its clearing. There may be buildings at the lower one. */
const OVERLAP = { above: 14, below: 4 };
/** A clearing further up than this has its landmark below it. */
const UPPER_EDGE = 190;

/**
 * The pieces that belong to a map and to nobody (Law 24). Pointing at one shows its card. The Elder Treetop is around
 * the slot that it adds: see `Clearing.tsx`.
 */
export function Landmarks({
  map,
  layout,
  view,
  names,
}: {
  map: MapInfo;
  layout: Layout;
  view: PlayerView;
  names: Names;
}) {
  return map.landmarks?.map(({ id, at }) => {
    const size = SIZES[id];
    if (!size) return null;
    const clearing = layout.at(at);
    const isBelow = clearing.y < UPPER_EDGE;
    const beside = {
      x: clearing.x + 8,
      y:
        clearing.y +
        (isBelow ? 1 : -1) *
          (CLEARING.height / 2 + size.height / 2 - (isBelow ? OVERLAP.below : OVERLAP.above)),
    };
    const water = id === 'ferry' ? landing(at, layout) : undefined;
    return (
      <Landmark key={id} {...{ id, at, names }} place={water ?? beside} size={size}>
        {id === 'blackmarket' && view.market && (
          <Market cards={view.market} names={names} you={view.you} isBelow={isBelow} height={size.height} />
        )}
      </Landmark>
    );
  });
}

function Landmark({
  id,
  at,
  names,
  place,
  size: { width, height },
  children,
}: {
  id: LandmarkId;
  at: ClearingId;
  names: Names;
  place: Point;
  size: { width: number; height: number };
  children: React.ReactNode;
}) {
  const { name, text } = getLandmark(id);
  return (
    <g data-landmark={id} className="landmark" style={{ transform: `translate(${place.x}px, ${place.y}px)` }}>
      {/* biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: nothing here can be clicked */}
      <g {...reads(landmarkCard(id))} role="img" aria-label={`${name} in ${names.clearing(at)}. ${text}`}>
        <image
          href={landmarkArt(id)}
          x={-width / 2}
          y={-height / 2}
          width={width}
          height={height}
          className="landmark-cut"
        />
      </g>
      {children}
    </g>
  );
}

const CARD = { width: 25, height: 35, step: 30 };
/** The three cards next to the Black Market, face down. Whoever left one there still sees which. */
function Market({
  cards,
  names,
  you,
  isBelow,
  height,
}: {
  cards: NonNullable<PlayerView['market']>;
  names: Names;
  you: number | null;
  isBelow: boolean;
  height: number;
}) {
  const y = isBelow ? height / 2 + 4 : -height / 2 - CARD.height - 4;
  return cards.map(({ by, card }, slot) => (
    <MarketCard
      // biome-ignore lint/suspicious/noArrayIndexKey: places next to the landmark
      key={slot}
      slot={slot}
      x={(slot - 1) * CARD.step - CARD.width / 2}
      y={y}
      label={
        card
          ? `You left ${names.card(card)} here`
          : `A card face down${by === null ? '' : `, left by ${by === you ? 'you' : names.seat(by)}`}`
      }
      card={card}
    />
  ));
}
function MarketCard({
  slot,
  x,
  y,
  label,
  card,
}: {
  slot: number;
  x: number;
  y: number;
  label: string;
  card: string | null;
}) {
  const thing = thingOf({ at: 'market', slot });
  const drop = useDrop(thing);
  const { decision, draft } = useAsked();
  // Once a card is chosen for it, or clicked in the hand.
  const chosen = draft.look ?? draft.steps.findLast((s) => s.subject)?.subject;
  const option = decision?.options.find(
    (o) => o.to && thingOf(o.to) === thing && o.subject && thingOf(o.subject) === chosen,
  );
  const canSwap = option !== undefined;
  const swap = () =>
    option && gesture({ type: 'pick', picks: { action: option.action, subject: chosen, to: thing } });
  const isLit = canSwap || drop['data-dropping'] !== undefined;
  const button = canSwap && {
    role: 'button',
    tabIndex: 0,
    'aria-label': `Swap for this one. ${label}`,
    className: 'cursor-pointer',
    onClick: swap,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      swap();
    },
  };
  return (
    <g {...drop} {...(card && reads(card))} {...button} data-market={slot} transform={`translate(${x} ${y})`}>
      <title>{label}</title>
      {isLit && (
        <rect
          x={-4}
          y={-4}
          width={CARD.width + 8}
          height={CARD.height + 8}
          rx={6}
          fill="var(--color-can)"
          className="can-rim"
        />
      )}
      <rect y={2} width={CARD.width} height={CARD.height} rx={3} fill="#0008" />
      <image
        href={cardBackArt}
        width={CARD.width}
        height={CARD.height}
        preserveAspectRatio="xMidYMid slice"
      />
      <rect width={CARD.width} height={CARD.height} rx={3} fill="none" stroke="#fff" strokeWidth={1.5} />
      {card && <circle cx={CARD.width} r={6} fill="var(--color-ink)" stroke="#fff" strokeWidth={1.5} />}
    </g>
  );
}
