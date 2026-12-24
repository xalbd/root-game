import { type CardId, type CardSuit, getCard, type PlayerView } from '@root/engine';
import { useState } from 'react';
import { factionUi } from '../factions/index.ts';
import { cardThing } from '../lib/choose.ts';
import { useAskedPile } from '../lib/details.ts';
import { suitName } from '../lib/names.ts';
import { Hand, type HandProps } from './Hand.tsx';
import { SuitIcon } from './icons.tsx';

const SUITS: CardSuit[] = ['fox', 'rabbit', 'mouse', 'frog', 'bird'];
/** Only the suits that there are. */
const bySuit = (cards: CardId[]) =>
  SUITS.map((suit) => ({ suit, cards: cards.filter((card) => getCard(card).suit === suit) })).filter(
    (group) => group.cards.length > 0,
  );

type Props = Omit<HandProps, 'cards' | 'header'> & { view: PlayerView };

/** Your hand and, if your faction has any, the other cards that only you can look at. */
export function OwnCards({ view, ...rest }: Props) {
  const seat = view.seats.find((s) => s.seat === view.you);
  const secret = factionUi(seat?.faction ?? '').secretPiles ?? [];
  const piles = secret.map((id) => ({
    id,
    name: factionUi(seat?.faction ?? '').piles[id] ?? id,
    cards: seat?.piles[id]?.cards ?? [],
  }));
  return piles.length === 0 ? (
    <Hand cards={view.hand} {...rest} />
  ) : (
    <Switcher hand={view.hand} piles={piles} {...rest} />
  );
}

interface Pile {
  id: string;
  name: string;
  cards: CardId[];
}

/** One at a time, since there is no room for both. What is asked about comes up by itself. */
function Switcher({ hand, piles, ...rest }: Omit<Props, 'view'> & { hand: CardId[]; piles: Pile[] }) {
  const all = [{ id: 'hand', name: 'hand', cards: hand }, ...piles];
  const only = (has: (card: CardId) => boolean) => {
    const [first, another] = all.filter((x) => x.cards.some(has));
    return another ? undefined : first?.id;
  };
  const now = only((card) => rest.marks.legal.has(cardThing(card)));
  const best = now ?? only((card) => rest.isUseful(cardThing(card)));
  // Choosing among them now brings them up again, even if the other cards were opened since.
  const wanted = best && `${best}${now ? ' now' : ''}`;
  const asked = useAskedPile((s) => s.asked);
  const [open, setOpen] = useState({ id: best ?? 'hand', wanted, asked });
  if (open.wanted !== wanted) setOpen({ id: best ?? open.id, wanted, asked });
  else if (open.asked !== asked) setOpen({ id: asked?.pile ?? open.id, wanted, asked });

  const pile = piles.find((x) => x.id === open.id);
  const header = (
    <div className="flex gap-1.5">
      {all.map(({ id, name, cards }) => (
        <button
          key={id}
          type="button"
          data-pile={id}
          aria-pressed={id === open.id}
          className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-2 text-sm font-semibold whitespace-nowrap pointer-fine:min-h-8 ${
            id === open.id
              ? 'border-white bg-white text-black'
              : 'border-white/45 bg-black/60 text-white hover:bg-black/75'
          }`}
          onClick={() => setOpen({ id, wanted, asked })}
        >
          {name.charAt(0).toUpperCase() + name.slice(1)} ({cards.length})
          {id !== 'hand' && <SuitCounts cards={cards} />}
        </button>
      ))}
    </div>
  );
  return pile ? (
    // They count for their suit, so they are sorted by it.
    <Hand pile={pile.name} cards={bySuit(pile.cards).flatMap((x) => x.cards)} header={header} {...rest} />
  ) : (
    <Hand cards={hand} header={header} {...rest} />
  );
}

/** Known at a glance, also while the other cards are open. */
export const SuitCounts = ({ cards }: { cards: CardId[] }) => (
  <span className="flex flex-wrap justify-center gap-x-1.5 text-xs">
    {bySuit(cards).map(({ suit, cards: { length } }) => (
      <span key={suit} className="inline-flex items-center gap-0.5">
        <SuitIcon suit={suit} className="size-4.5" />
        <span className="sr-only">{suitName(suit)} </span>
        {length}
      </span>
    ))}
  </span>
);
