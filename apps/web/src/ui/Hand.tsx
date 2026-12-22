import { type CardId, getCard } from '@root/engine';
import type { ReactNode } from 'react';
import { cardArt } from '../lib/art.ts';
import { cardThing, type Marks, type Thing } from '../lib/choose.ts';
import { suitName } from '../lib/names.ts';
import { Cost, cardText } from './CardFace.tsx';
import { SuitIcon } from './icons.tsx';
import { useGrab } from './useDrag.ts';

export interface HandProps {
  cards: CardId[];
  /** Instead of the usual title. */
  header?: ReactNode;
  marks: Marks;
  /** Whether anything can be done with a card right now. */
  isUseful: (thing: Thing) => boolean;
  disabled: boolean;
  onThing: (thing: Thing) => void;
  onRead: (card: CardId) => void;
}

/** All of your cards at once. Those that can be used can be clicked, and then the actions say what for. */
export function Hand({ cards, header, marks, isUseful, disabled, onThing, onRead }: HandProps) {
  return (
    <section
      data-zone="hand"
      aria-label="Your hand"
      className="panel flex min-h-0 min-w-0 flex-col gap-1.5 p-2"
    >
      {header ?? (
        <div className="flex items-baseline justify-between gap-x-3 px-0.5">
          <h2 className="text-sm font-semibold">Your hand ({cards.length})</h2>
          {cards.some((card) => isUseful(cardThing(card))) && (
            <p className="text-xs text-muted">The framed cards can be used now</p>
          )}
        </div>
      )}
      {cards.length === 0 && <p className="px-0.5 text-sm text-muted">You have no cards.</p>}
      <ul className="relative -m-1 grid auto-rows-[3.625rem] grid-cols-2 gap-1.5 overflow-y-auto p-1 max-lg:auto-rows-[4.5rem]">
        {cards.map((card) => (
          <HandCard
            key={card}
            {...{ card, marks, disabled, onThing, onRead }}
            useful={isUseful(cardThing(card))}
          />
        ))}
      </ul>
    </section>
  );
}

function HandCard({
  card: id,
  marks,
  useful,
  disabled,
  onThing,
  onRead,
}: Omit<HandProps, 'cards' | 'header' | 'isUseful'> & { card: CardId; useful: boolean }) {
  const card = getCard(id);
  const thing = cardThing(id);
  const grab = useGrab(thing);
  const chosen = marks.chosen.has(thing) || (marks.amounts.get(thing)?.value ?? 0) > 0;
  const text = cardText(card);
  const face = (
    <>
      <span
        className="relative w-10 shrink-0 rounded-l-xs bg-size-[165%] bg-position-[50%_36%]"
        style={{ backgroundImage: `url(${cardArt(id)})` }}
      >
        <SuitIcon suit={card.suit} className="absolute bottom-0.5 left-0.5 size-4.5" />
      </span>
      <span className="min-w-0 flex-1 py-1.5 pr-1.5">
        <span className="flex items-center justify-between gap-1">
          <strong className="truncate text-xs leading-tight font-semibold">
            <span className="sr-only">{suitName(card.suit)}: </span>
            {card.name}
          </strong>
          {'cost' in card && <Cost cost={card.cost} className="size-3.5" />}
        </span>
        <span className="line-clamp-2 text-[0.6875rem] leading-tight max-lg:line-clamp-3">{text}</span>
      </span>
    </>
  );
  const look = 'flex size-full gap-1.5 overflow-hidden rounded-md border-l-6 text-left cursor-pointer';
  return (
    <li className="min-w-0" title={`${card.name}: ${text}`}>
      {useful ? (
        <button
          type="button"
          {...grab}
          disabled={disabled}
          aria-pressed={chosen}
          className={`${look} ring-ink disabled:cursor-not-allowed ${
            chosen ? 'bg-ink text-panel ring-2' : 'ring-2 hover:bg-paper'
          }`}
          style={{ borderColor: `var(--color-suit-${card.suit})` }}
          onClick={() => onThing(thing)}
        >
          {face}
        </button>
      ) : (
        <button
          type="button"
          className={`${look} ring-1 ring-line hover:bg-paper`}
          style={{ borderColor: `var(--color-suit-${card.suit})` }}
          onClick={() => onRead(id)}
        >
          {face}
          <span className="sr-only">, read the card</span>
        </button>
      )}
    </li>
  );
}
