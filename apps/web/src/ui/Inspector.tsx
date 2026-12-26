import {
  type CardId,
  findCard,
  findQuest,
  getHireling,
  type HirelingInfo,
  type PlayerView,
  type SeatView,
} from '@root/engine';
import { type ReactNode, useEffect, useRef } from 'react';
import { factionUi } from '../factions/index.ts';
import { cardArt, isWide } from '../lib/art.ts';
import { closeDetail, type Detail, openWithin, useDetails } from '../lib/details.ts';
import { goalOf, isScoring } from '../lib/goal.ts';
import { count, itemName, itemState, join, type Names, upper } from '../lib/names.ts';
import { warriorsOn } from '../lib/onCards.ts';
import { CardChip } from './CardChip.tsx';
import { CardFace, HirelingFace, QuestFace } from './CardFace.tsx';
import { ItemIcon } from './icons.tsx';
import { SuitCounts } from './OwnCards.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { panelProps } from './SeatCard.tsx';

const openCard = (card: CardId) => openWithin({ type: 'card', card });

/** Whatever someone opened to read, beside the map on a large screen and at the bottom of a small one. */
export function Inspector({
  view,
  names,
  boardOf,
}: {
  view: PlayerView;
  names: Names;
  /** A player's whole board, where it doesn't lie on the map instead. */
  boardOf: (seat: SeatView) => ReactNode;
}) {
  const open = useDetails((s) => s.open);
  const detail = open.at(-1);
  const title = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  const key = JSON.stringify(detail);

  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever something else is opened
  useEffect(() => {
    if (!detail) {
      if (opener.current instanceof HTMLElement && document.activeElement === document.body)
        opener.current.focus();
      opener.current = null;
      return;
    }
    opener.current ??= document.activeElement;
    title.current?.focus({ preventScroll: true });
  }, [key]);

  if (!detail) return null;
  const seat = detail.type === 'seat' && view.seats.find((s) => s.seat === detail.seat);
  const board = seat && boardOf(seat);
  return (
    <section
      aria-labelledby="detail-title"
      data-inspector=""
      className="note flex min-h-0 flex-col border-2 border-ink max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:max-h-[80dvh] max-lg:rounded-b-none max-lg:shadow-2xl lg:max-h-[65%] lg:shrink-0"
    >
      <header className="flex items-center justify-between gap-2 border-b border-line py-1.5 pr-1.5 pl-3">
        <h2 id="detail-title" ref={title} tabIndex={-1} className="min-w-0 font-semibold outline-none">
          {titleOf(detail, names)}
        </h2>
        <button type="button" className="btn" onClick={closeDetail}>
          {open.length > 1 ? 'Back' : 'Close'}
        </button>
      </header>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: to scroll it with the keyboard */}
      <div tabIndex={0} className="fades grid min-h-0 content-start gap-3 overflow-y-auto p-3 text-sm">
        {board && <div className="-mx-3 -mt-3 min-h-65.5 overflow-x-auto p-2">{board}</div>}
        <Content detail={detail} view={view} names={names} />
      </div>
    </section>
  );
}

/** The side of a hireling card that this stands for. */
const hirelingOn = (card: CardId): HirelingInfo | null =>
  isWide(card) ? getHireling(card.slice('hireling-'.length)) : null;

const PILES = {
  discard: 'Discard pile',
  available: 'Dominance cards beside the map',
  pond: 'The Pond',
};
function titleOf(detail: Detail, names: Names): string {
  switch (detail.type) {
    case 'card':
      return (
        (findCard(detail.card) ?? findQuest(detail.card))?.name ?? hirelingOn(detail.card)?.name ?? 'Card'
      );
    case 'seat':
      return names.seat(detail.seat);
    case 'pile':
      if ('seat' in detail)
        return upper(factionUi(names.faction(detail.seat)).piles[detail.pile] ?? detail.pile);
      return PILES[detail.pile];
  }
}

function Content({ detail, view, names }: { detail: Detail; view: PlayerView; names: Names }) {
  switch (detail.type) {
    case 'card': {
      const quest = findQuest(detail.card);
      if (quest) return <QuestFace quest={quest} />;
      const card = findCard(detail.card);
      const hireling = hirelingOn(detail.card);
      if (hireling) return <HirelingFace hireling={hireling} />;
      return card ? <CardFace card={card} /> : <p>There is nothing to read on this card.</p>;
    }
    case 'pile':
      if ('seat' in detail) {
        const { parts } = factionUi(names.faction(detail.seat));
        const cards = view.seats[detail.seat]?.piles[detail.pile]?.cards ?? [];
        return (
          <>
            <p className="text-muted">{parts?.[detail.pile]?.text}</p>
            <SuitCounts cards={cards} />
            <Spread cards={cards.toReversed()} />
          </>
        );
      }
      return (
        <>
          {detail.pile === 'available' && (
            <p className="text-muted">
              In your Daylight you can take one by spending a card of the same suit. At 10 points or more you
              can activate it to win in its way instead of by points.
            </p>
          )}
          {detail.pile === 'pond' && (
            <p className="text-muted">
              Discarded frog cards. Whoever draws may take the first card from here instead of from the deck.
              A new deck takes them all in.
            </p>
          )}
          <Spread cards={(view[detail.pile] ?? []).toReversed()} />
        </>
      );
    case 'seat': {
      const seat = view.seats.find((s) => s.seat === detail.seat);
      return seat ? <SeatDetails seat={seat} view={view} names={names} /> : null;
    }
  }
}

const Cards = ({ cards }: { cards: CardId[] }) => (
  <ul className="flex flex-wrap gap-1.5">
    {cards.map((card) => (
      <li key={card} className="max-w-full">
        <CardChip card={card} onOpen={openCard} />
      </li>
    ))}
  </ul>
);

/** A pile laid out, the last card first. */
const Spread = ({ cards }: { cards: CardId[] }) => (
  <ul className="grid grid-cols-3 gap-1.5">
    {cards.map((card) => (
      <li key={card}>
        <button type="button" className="block w-full cursor-pointer" onClick={() => openCard(card)}>
          <img
            src={cardArt(card)}
            alt={findCard(card)?.name ?? card}
            className="w-full rounded-md shadow-sm"
          />
        </button>
      </li>
    ))}
  </ul>
);

function SeatDetails({ seat, view, names }: { seat: SeatView; view: PlayerView; names: Names }) {
  const { name, intro, Details, piles, usesItems } = factionUi(seat.faction);
  const goal = goalOf(seat, view, names);
  return (
    <>
      <div className="flex items-center gap-2">
        <PlayerMark faction={seat.faction} className="size-10" />
        <p>
          <strong className="font-semibold">{name}</strong>
          <br />
          {isScoring(seat) && `${seat.score} of ${view.targetScore} points`}
          {isScoring(seat) && goal && <br />}
          {goal && `${goal.text}. ${goal.progress}`}
        </p>
      </div>
      {intro && <p className="text-muted">{intro.style}</p>}
      <section className="grid gap-1">
        <h3 className="font-semibold">{usesItems ? 'Items and crafted cards' : 'Crafted'}</h3>
        {seat.items.length + seat.play.length === 0 && <p className="text-muted">Nothing yet.</p>}
        {seat.items.length > 0 && (
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {seat.items.map(({ id, item, exhausted, damaged }) => (
              <li key={id} className="flex items-center gap-1">
                <ItemIcon item={item} className="size-6" /> {itemName(item)}
                {itemState({ exhausted, damaged }) && ` (${itemState({ exhausted, damaged })})`}
              </li>
            ))}
          </ul>
        )}
        {seat.play.length > 0 && <Cards cards={seat.play} />}
        {seat.play.map((card) => {
          const on = warriorsOn(seat, card);
          if (on.length === 0) return null;
          return (
            <p key={card}>
              On {findCard(card)?.name}:{' '}
              {join(on.map(([owner, n]) => `${count(n, 'warrior')} of ${names.seat(owner)}`))}.
            </p>
          );
        })}
      </section>
      {Details ? (
        <Details {...panelProps({ seat, view, names, onCard: openCard })} />
      ) : (
        Object.entries(seat.piles).map(([pile, { count: n, cards }]) => (
          <section key={pile}>
            <h3 className="font-semibold">
              {piles[pile] ?? pile}: {n}
            </h3>
            {cards && <Cards cards={cards} />}
          </section>
        ))
      )}
    </>
  );
}
