import { type CardId, type Decision, getCard } from '@root/engine';
import type { Gesture } from '../lib/choose.ts';
import { CardFace } from './CardFace.tsx';

interface Props {
  cards: CardId[];
  decision: Decision | undefined;
  disabled: boolean;
  onGesture: (g: Gesture) => void;
}

export function Hand({ cards, decision, disabled, onGesture }: Props) {
  const playable = new Set(
    decision?.options.flatMap((o) => (o.subject?.type === 'card' ? [o.subject.card] : [])),
  );
  return (
    <section aria-label="Your hand" className="panel flex min-w-0 flex-col gap-2 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-sm font-semibold">Your hand ({cards.length})</h2>
        <p className="text-xs text-muted">In this practice game, only ambushes have an effect.</p>
      </div>
      {cards.length === 0 && <p className="text-sm text-muted">You have no cards.</p>}
      {/* Relative, or the hidden text of cards that are scrolled out of view would widen the page. */}
      <ul className="relative -m-1 flex gap-2.5 overflow-x-auto p-1">
        {cards.map((card) => (
          <li key={card} className="shrink-0">
            {playable.has(card) ? (
              <button
                type="button"
                disabled={disabled}
                className="block cursor-pointer rounded-lg text-left ring-3 ring-ink disabled:cursor-not-allowed"
                onClick={() => onGesture({ type: 'pick', picks: { subject: `card:${card}` } })}
              >
                <span className="sr-only">Play </span>
                <CardFace card={getCard(card)} />
              </button>
            ) : (
              <CardFace card={getCard(card)} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
