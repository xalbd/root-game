import { type CardId, getCard } from '@root/engine';
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { cardArt } from '../lib/art.ts';
import { cardThing, type Marks, type Thing } from '../lib/choose.ts';
import { suitName } from '../lib/names.ts';
import { onceMoved } from '../lib/pointer.ts';
import { Cost, cardText } from './CardFace.tsx';
import { ChosenMark } from './icons.tsx';
import { useGrab } from './useDrag.ts';

export interface HandProps {
  cards: CardId[];
  /** What they are called if they are not your hand. These stay where they are, so they can't be dragged. */
  pile?: string;
  /** Instead of the usual title. */
  header?: ReactNode;
  marks: Marks;
  /** What to choose cards for, if there is nothing else to do with them now. */
  hint?: string | undefined;
  /** Whether anything can be done with a card right now. */
  isUseful: (thing: Thing) => boolean;
  disabled: boolean;
  onThing: (thing: Thing) => void;
  onRead: (card: CardId) => void;
}

/** All of your cards in little room, so they overlap. Pointing at one shows it large above them, and moving on the next one. */
export function Hand({ cards, pile, header, marks, hint, isUseful, disabled, onThing, onRead }: HandProps) {
  // Where a game begins the mouse can lie on the hand already, and a card would cover the first question.
  const [isResting, setResting] = useState(true);
  useEffect(() => onceMoved(() => setResting(false)), []);
  return (
    <section
      data-zone={pile ? undefined : 'hand'}
      aria-label={`Your ${pile ?? 'hand'}`}
      className="flex min-h-0 min-w-0 flex-col gap-1.5 max-lg:panel max-lg:p-2"
    >
      {header ?? (
        <div className="flex h-5 items-baseline justify-between gap-x-3 px-0.5 lg:text-on-wood">
          <h2 className="shrink-0 font-heading text-lg leading-none">
            Your hand <span className="font-sans text-sm">({cards.length})</span>
          </h2>
          {cards.some((card) => isUseful(cardThing(card)) && !isChosen(marks, card)) && (
            <p className="min-w-0 truncate text-xs">{hint ?? 'Violet edge: can be used now'}</p>
          )}
        </div>
      )}
      {cards.length === 0 && <p className="px-0.5 text-sm lg:text-on-wood">You have no {pile ?? 'cards'}.</p>}
      <ul
        className={`hand-cards relative flex w-fit max-w-full px-1 pt-2 ${header ? 'hand-cards-low' : ''}`}
        data-resting={isResting || undefined}
        style={{ '--cards': cards.length } as CSSProperties}
      >
        {cards.map((card, i) => (
          <HandCard
            key={card}
            {...{ card, marks, disabled, onThing, onRead }}
            useful={isUseful(cardThing(card))}
            fan={fanned(i, cards.length)}
            movable={!pile}
          />
        ))}
      </ul>
    </section>
  );
}

const isChosen = ({ chosen, amounts }: Marks, card: CardId) =>
  chosen.has(cardThing(card)) || (amounts.get(cardThing(card))?.value ?? 0) > 0;

/** Held like a real hand: the outer cards lean outwards and lie a little lower. Never so far that they are hard to read. */
function fanned(i: number, cards: number): CSSProperties {
  const middle = (cards - 1) / 2;
  const fromMiddle = i - middle;
  const lean = fromMiddle * Math.min(1.6, 3.5 / Math.max(middle, 1));
  return {
    '--at': cards > 1 ? i / (cards - 1) : 0,
    '--lean': `${lean.toFixed(2)}deg`,
    '--lower': `${((lean / 3.5) ** 2 * 7).toFixed(1)}px`,
  } as CSSProperties;
}

function HandCard({
  card: id,
  marks,
  useful,
  fan,
  movable,
  disabled,
  onThing,
  onRead,
}: Omit<HandProps, 'cards' | 'pile' | 'header' | 'isUseful'> & {
  card: CardId;
  useful: boolean;
  fan: CSSProperties;
  movable: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const card = getCard(id);
  const thing = cardThing(id);
  const grab = useGrab(thing);
  const chosen = isChosen(marks, id);
  const words = (
    <>
      <strong className="font-semibold">
        <span className="sr-only">{suitName(card.suit)}: </span>
        {card.name}
      </strong>
      {'cost' in card && <Cost cost={card.cost} className="size-3.5" />}
      <span>{cardText(card)}</span>
    </>
  );
  const face = failed ? (
    <span
      className="grid h-full content-start gap-1 border-t-8 bg-panel p-2 text-left text-xs text-ink"
      style={{ borderColor: `var(--color-suit-${card.suit})` }}
    >
      {words}
    </span>
  ) : (
    <>
      <img src={cardArt(id)} alt="" draggable={false} className="size-full" onError={() => setFailed(true)} />
      <span className="sr-only">{words}</span>
    </>
  );
  return (
    <li className="group min-w-0" style={fan}>
      <div className="relative">
        <button
          type="button"
          data-card={thing}
          {...(useful && movable ? grab : {})}
          disabled={useful && disabled}
          aria-pressed={useful ? chosen : undefined}
          className={`hand-card block cursor-pointer overflow-hidden rounded-lg shadow-md disabled:cursor-not-allowed ${
            chosen ? 'hand-card-chosen' : useful ? 'hand-card-useful' : ''
          }`}
          onClick={() => (useful ? onThing(thing) : onRead(id))}
        >
          {face}
          {!useful && <span className="sr-only">, read the card</span>}
        </button>
        {chosen && <ChosenMark className="-top-5 -left-2 size-6" />}
      </div>
      {!failed && (
        <span aria-hidden="true" className="hand-zoom">
          <img src={cardArt(id)} alt="" className="w-full rounded-xl" />
        </span>
      )}
    </li>
  );
}
