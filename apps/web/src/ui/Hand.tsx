import { type CardId, getCard } from '@root/engine';
import { cardThing, type Marks, type Thing } from '../lib/choose.ts';
import { CardFace } from './CardFace.tsx';

interface Props {
  cards: CardId[];
  marks: Marks;
  /** Whether anything can be done with a card right now. */
  isUseful: (thing: Thing) => boolean;
  disabled: boolean;
  onThing: (thing: Thing) => void;
}

/** Cards that can be used can be clicked, and then the actions say what for. */
export function Hand({ cards, marks, isUseful, disabled, onThing }: Props) {
  return (
    <section aria-label="Your hand" className="panel flex min-h-0 min-w-0 flex-col gap-1.5 p-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-sm font-semibold">Your hand ({cards.length})</h2>
        {cards.some((card) => isUseful(cardThing(card))) && (
          <p className="text-xs text-muted">Choose a framed card to see what you can do with it.</p>
        )}
      </div>
      {cards.length === 0 && <p className="text-sm text-muted">You have no cards.</p>}
      {/* Relative, or the hidden text of cards that are scrolled out of view would widen the page. */}
      <ul className="relative -m-1 flex gap-2 overflow-x-auto p-1">
        {cards.map((id) => {
          const thing = cardThing(id);
          const chosen = marks.chosen.has(thing) || (marks.amounts.get(thing)?.value ?? 0) > 0;
          const legal = marks.legal.has(thing);
          const face = <CardFace card={getCard(id)} />;
          return (
            <li key={id} className="relative shrink-0">
              {isUseful(thing) ? (
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={chosen}
                  className={`block cursor-pointer rounded-lg text-left ring-ink disabled:cursor-not-allowed ${
                    chosen ? 'ring-4' : legal ? 'ring-3' : 'ring-2 ring-ink/50 hover:ring-ink'
                  }`}
                  onClick={() => onThing(thing)}
                >
                  {face}
                  {chosen && (
                    <span className="absolute top-1 right-1 rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-panel">
                      Chosen
                    </span>
                  )}
                </button>
              ) : (
                face
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
