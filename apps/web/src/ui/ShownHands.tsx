import { type CardId, findCard, type Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useMemo, useState } from 'react';
import { cardArt } from '../lib/art.ts';
import { toggleDetail } from '../lib/details.ts';
import { type Names, suitName } from '../lib/names.ts';
import { loadSeen, saveSeen, shownHands } from '../lib/shown.ts';
import { CardChip } from './CardChip.tsx';
import { reads } from './CardZoom.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { useIsPhone } from './useIsPhone.ts';

interface Props {
  code: string;
  log: PublicLogEntry[];
  you: Seat | null;
  names: Names;
  /** A choice needs the room. Then they are small, on one line, and pointing at them shows them whole. */
  isBrief: boolean;
}

/** Cards that somebody had to show to you alone. They stay until you close them or have had a turn since, so that you can't miss them. */
export function ShownHands({ code, log, you, names, isBrief }: Props) {
  const [seen, setSeen] = useState(() => loadSeen(code));
  const shown = useMemo(() => shownHands(log, you, seen), [log, you, seen]);
  const close = () => {
    const version = Math.max(...shown.map((s) => s.version));
    saveSeen(code, version);
    setSeen(version);
  };
  const isPhone = useIsPhone();
  const open = (card: CardId) => toggleDetail({ type: 'card', card });
  // With Codebreakers it can be everybody's hand, and the map needs its room.
  const isShort = shown.length > 1;
  const isRow = (isBrief || shown.length > 2) && !isPhone;
  const panel =
    shown.length > 0 &&
    (isRow ? (
      <section
        aria-label="Shown to you"
        data-shown-hands=""
        className="note flex shrink-0 items-center gap-2 border-2 border-ink py-1 pr-1.5 pl-2"
      >
        <ul className="flex min-w-0 flex-1 flex-wrap gap-x-2 gap-y-1">
          {shown.map(({ seat, cards, gone }) => (
            <li
              key={seat}
              className="flex min-w-0 items-center gap-1"
              style={isShort ? shareOf(cards.length) : undefined}
            >
              <PlayerMark faction={names.faction(seat)} className="size-6" />
              <p className="sr-only">
                {names.seat(seat)} showed you their hand. Nobody else saw{' '}
                {cards.length === 1 ? 'this card' : 'these cards'}:
              </p>
              {!isShort && cards.length <= BESIDE_NAME && (
                <p
                  aria-hidden="true"
                  title="Only you see these cards"
                  className="mr-1 max-w-24 shrink-0 text-xs leading-tight font-semibold"
                >
                  Hand of
                  <span className="block truncate">{names.seat(seat)}</span>
                </p>
              )}
              {cards.length === 0 ? (
                <p className="text-xs">no cards</p>
              ) : (
                <Fan cards={cards} gone={gone} onOpen={open} isSmall />
              )}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn shrink-0 lg:min-h-7 lg:px-2 lg:py-0.5 lg:text-xs"
          onClick={close}
        >
          Close
        </button>
      </section>
    ) : (
      <section
        aria-label="Shown to you"
        data-shown-hands=""
        className="note relative flex shrink-0 items-start gap-3 border-2 border-ink py-1.5 pr-1.5 pl-3 max-lg:[grid-area:shown] lg:pl-2.5"
      >
        <ul className="flex min-w-0 flex-1 flex-wrap gap-x-5 gap-y-1.5">
          {shown.map(({ seat, cards, gone }) => (
            <li key={seat} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 lg:w-full">
              <PlayerMark faction={names.faction(seat)} className="size-7" />
              {isShort ? (
                <p className="text-sm font-semibold" title="Only you see these cards">
                  {names.seat(seat)}'s hand:
                </p>
              ) : (
                <p className="text-sm max-lg:basis-[calc(100%-2.5rem)] lg:mr-16 lg:flex-1">
                  <strong className="font-semibold">{names.seat(seat)} showed you their hand.</strong>
                  <span className="lg:sr-only">
                    {' '}
                    Nobody else saw {cards.length === 1 ? 'this card' : 'these cards'}:
                  </span>
                </p>
              )}
              {cards.length === 0 && <p className="text-sm">no cards</p>}
              {isPhone
                ? cards.map((card) => <CardChip key={card} card={card} onOpen={open} />)
                : cards.length > 0 && <Fan cards={cards} gone={gone} onOpen={open} />}
            </li>
          ))}
        </ul>
        <button type="button" className="btn shrink-0 lg:absolute lg:top-1 lg:right-1" onClick={close}>
          Close
        </button>
      </section>
    ));
  // Always there, because screen readers only announce changes to what they know.
  return (
    <div aria-live="polite" className="contents">
      {panel}
    </div>
  );
}

/** Of a card that lies under the next one, in pixels: enough to point at (WCAG 2.5.8 asks for 24). */
const IN_SIGHT = 25;
/** As many of one hand as have that much beside the name of its owner. */
const BESIDE_NAME = 4;
/** An equal part of the room that is left. Then hands may need a second row. */
const shareOf = (cards: number) => ({
  flex: `${Math.max(0, cards - 1)} 1 calc(4rem + ${Math.max(0, cards - 1) * IN_SIGHT}px)`,
  maxWidth: 'max-content',
});

/** As real cards, side by side. Many of them lie on each other, with their suits in sight. */
const Fan = ({
  cards,
  gone,
  onOpen,
  isSmall = false,
}: {
  cards: CardId[];
  gone: CardId[];
  onOpen: (card: CardId) => void;
  isSmall?: boolean;
}) => (
  <ul className={`flex min-w-0 gap-1 pr-0.5 ${isSmall ? '' : 'w-full'}`}>
    {cards.map((card) => {
      const info = findCard(card);
      const isGone = gone.includes(card);
      return (
        <li
          key={card}
          className={`min-w-0 last:shrink-0 ${isSmall ? 'flex-[0_1_2rem]' : 'flex-[0_1_3.75rem]'}`}
        >
          <button
            type="button"
            {...reads(card)}
            className={`relative block cursor-pointer rounded-sm shadow-md ${isSmall ? 'w-8' : 'w-15'}`}
            onClick={() => onOpen(card)}
          >
            <img
              src={cardArt(card)}
              alt=""
              draggable={false}
              className={`w-full rounded-sm ${isGone ? 'opacity-35 grayscale' : ''}`}
            />
            {isGone && <GoneMark />}
            <span className="sr-only">
              {info?.name} ({info && suitName(info.suit)}){isGone && ', has left their hand since'}, read the
              card
            </span>
          </button>
        </li>
      );
    })}
  </ul>
);

/** Crosses out a card that has left the hand since. */
const GoneMark = () => (
  <svg viewBox="0 0 10 14" className="absolute inset-0 size-full" aria-hidden="true">
    <path d="M1.5 12.5L8.5 1.5" stroke="#23201a" strokeWidth={1.2} strokeLinecap="round" />
  </svg>
);
