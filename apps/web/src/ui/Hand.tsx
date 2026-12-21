import { type CardId, type Decision, getCard } from '@root/engine';
import type { Gesture } from '../lib/choose.ts';
import { SuitPill } from './icons.tsx';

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
      <h2 className="text-sm font-semibold">Your hand ({cards.length})</h2>
      {cards.length === 0 && <p className="text-sm text-muted">You have no cards.</p>}
      <ul className="-m-1 flex gap-2.5 overflow-x-auto p-1">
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
                <CardFace card={card} />
              </button>
            ) : (
              <CardFace card={card} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CardFace({ card }: { card: CardId }) {
  const { name, suit, text } = getCard(card);
  return (
    <span
      className="grid h-36 w-32 content-start gap-1 rounded-lg border border-edge border-t-8 bg-panel p-2"
      style={{ borderTopColor: `var(--color-suit-${suit})` }}
    >
      <SuitPill suit={suit} />
      <strong className="text-sm leading-tight font-semibold">{name}</strong>
      <span className="text-[0.6875rem] leading-tight text-muted">{text}</span>
    </span>
  );
}
