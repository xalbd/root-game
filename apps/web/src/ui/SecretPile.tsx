import { type CardId, type CardSuit, getCard } from '@root/engine';
import { cardThing } from '../lib/choose.ts';
import { suitName } from '../lib/names.ts';
import { cardText } from './CardFace.tsx';
import type { HandProps } from './Hand.tsx';
import { SuitIcon } from './icons.tsx';

const SUITS: CardSuit[] = ['fox', 'rabbit', 'mouse', 'bird'];
/** Only the suits that there are. */
export const bySuit = (cards: CardId[]) =>
  SUITS.map((suit) => ({ suit, cards: cards.filter((card) => getCard(card).suit === suit) })).filter(
    (group) => group.cards.length > 0,
  );

/** Cards that count for their suit, so they are sorted by it. Used like the cards in the hand. */
export function SecretPile({
  name,
  cards,
  header,
  marks,
  isUseful,
  disabled,
  onThing,
  onRead,
}: HandProps & { name: string }) {
  return (
    <section aria-label={`Your ${name}`} className="panel flex min-h-0 min-w-0 flex-col gap-1.5 p-2">
      {header}
      {cards.length === 0 && <p className="px-0.5 text-sm text-muted">You have no {name}.</p>}
      <div className="relative -m-1 grid content-start gap-1.5 overflow-y-auto p-1">
        {bySuit(cards).map((group) => (
          <section
            key={group.suit}
            aria-label={suitName(group.suit)}
            className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-start gap-1.5"
          >
            <h3 className="flex min-h-11 items-center gap-1.5 text-sm font-medium pointer-fine:min-h-8">
              <SuitIcon suit={group.suit} />
              {suitName(group.suit)}
            </h3>
            <ul className="flex flex-wrap gap-1.5">
              {group.cards.map((id) => {
                const card = getCard(id);
                const thing = cardThing(id);
                const useful = isUseful(thing);
                const chosen = marks.chosen.has(thing) || (marks.amounts.get(thing)?.value ?? 0) > 0;
                return (
                  <li key={id} className="min-w-0" title={`${card.name}: ${cardText(card)}`}>
                    <button
                      type="button"
                      data-card={thing}
                      disabled={useful && disabled}
                      aria-pressed={useful ? chosen : undefined}
                      className={`flex min-h-11 max-w-full cursor-pointer items-center rounded-md border-l-6 px-2 text-xs font-semibold ring-ink disabled:cursor-not-allowed pointer-fine:min-h-8 ${
                        chosen
                          ? 'bg-ink text-panel ring-2'
                          : `hover:bg-paper ${useful ? 'ring-2' : 'ring-1 ring-line!'}`
                      }`}
                      style={{ borderColor: `var(--color-suit-${card.suit})` }}
                      onClick={() => (useful ? onThing(thing) : onRead(id))}
                    >
                      <span className="truncate">{card.name}</span>
                      {!useful && <span className="sr-only">, read the card</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
