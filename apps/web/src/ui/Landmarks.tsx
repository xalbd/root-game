import { type ClearingId, getLandmark, type LandmarkId, type MapInfo, type PlayerView } from '@root/engine';
import type { KeyboardEvent } from 'react';
import { cardBackArt, landmarkArt, landmarkCard } from '../lib/art.ts';
import { usedLandmark } from '../lib/choiceText.ts';
import { stageOf, thingOf } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import type { Layout, Point } from './boardGeometry.ts';
import { reads } from './CardZoom.tsx';
import { EDGE, landmarkSpots } from './landmarkSpots.ts';
import { useDrop } from './useDrag.ts';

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
  return landmarkSpots(map, layout).map(({ id, at, isRow, x, y, width, height }) => (
    <Landmark key={id} {...{ id, at, names }} place={{ x, y }} size={{ width, height }}>
      {id === 'blackmarket' && view.market && (
        <Market cards={view.market} names={names} you={view.you} {...{ isRow, width, height }} />
      )}
    </Landmark>
  ));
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
  const { decision, draft } = useAsked();
  const label = `${name} in ${names.clearing(at)}. ${text}`;
  // Using one begins here, or with the card that it takes.
  const use = decision?.options.find((o) => usedLandmark(o.action)?.id === id);
  const isChosen = use !== undefined && draft.steps.some((s) => s.action === use.action);
  const canUse = use !== undefined && draft.steps.length === 0 && draft.look === null;
  const begin = () => use && gesture({ type: 'pick', picks: { action: use.action }, isBrief: true });
  const rim = (canUse || isChosen) && (
    <rect
      x={-width / 2 - 4}
      y={-height / 2 - 4}
      width={width + 8}
      height={height + 8}
      rx={8}
      fill={isChosen ? 'var(--color-ink)' : 'var(--color-can)'}
      className={isChosen ? '' : 'can-rim'}
    />
  );
  const picture = (
    <image
      href={landmarkArt(id)}
      x={-width / 2 - EDGE}
      y={-height / 2 - EDGE}
      width={width + 2 * EDGE}
      height={height + 2 * EDGE}
    />
  );
  return (
    <g data-landmark={id} className="landmark" style={{ transform: `translate(${place.x}px, ${place.y}px)` }}>
      {rim}
      {canUse ? (
        // biome-ignore lint/a11y/useSemanticElements: an HTML button can't be placed inside SVG
        <g
          {...reads(landmarkCard(id))}
          role="button"
          tabIndex={0}
          aria-label={`Use the ${label}`}
          className="cursor-pointer"
          onClick={begin}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            begin();
          }}
        >
          {picture}
        </g>
      ) : (
        // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: nothing here can be clicked
        <g {...reads(landmarkCard(id))} role="img" aria-label={label}>
          {picture}
        </g>
      )}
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
  isRow,
  width,
  height,
}: {
  cards: NonNullable<PlayerView['market']>;
  names: Names;
  you: number | null;
  isRow: boolean;
  width: number;
  height: number;
}) {
  const y = isRow ? -CARD.height / 2 : -height / 2 - CARD.height - 4;
  const middle = isRow ? -width / 2 - EDGE - 1.5 * CARD.step : 0;
  return cards.map(({ by, card }, slot) => (
    <MarketCard
      // biome-ignore lint/suspicious/noArrayIndexKey: places next to the landmark
      key={slot}
      slot={slot}
      x={middle + (slot - 1) * CARD.step - CARD.width / 2}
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
  const stage = decision && stageOf(decision, draft);
  // The only card in the hand needs no click.
  const asked = stage?.at === 'choose' && stage.facet === 'to' ? stage.known.subject : undefined;
  const chosen = draft.look ?? draft.steps.findLast((s) => s.subject)?.subject ?? asked;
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
          data-lit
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
