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
}

/** Cards that somebody had to show to you alone. They stay until you close them or have had a turn since, so that you can't miss them. */
export function ShownHands({ code, log, you, names }: Props) {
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
  const panel = shown.length > 0 && (
    <section
      aria-label="Shown to you"
      data-shown-hands=""
      className="panel relative flex shrink-0 items-start gap-3 border-2 border-ink py-1.5 pr-1.5 pl-3 max-lg:[grid-area:shown] lg:pl-2.5"
    >
      <ul className="flex min-w-0 flex-1 flex-wrap gap-x-5 gap-y-1.5">
        {shown.map(({ seat, cards }) => (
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
              : cards.length > 0 && <Fan cards={cards} onOpen={open} />}
          </li>
        ))}
      </ul>
      <button type="button" className="btn shrink-0 lg:absolute lg:top-1 lg:right-1" onClick={close}>
        Close
      </button>
    </section>
  );
  // Always there, because screen readers only announce changes to what they know.
  return (
    <div aria-live="polite" className="contents">
      {panel}
    </div>
  );
}

/** As real cards, side by side. Many of them lie on each other, with their suits in sight. */
const Fan = ({ cards, onOpen }: { cards: CardId[]; onOpen: (card: CardId) => void }) => (
  <ul className="flex w-full gap-1 pr-0.5">
    {cards.map((card) => {
      const info = findCard(card);
      return (
        <li key={card} className="min-w-0 flex-[0_1_3.75rem] last:shrink-0">
          <button
            type="button"
            {...reads(card)}
            className="block w-15 cursor-pointer rounded-sm shadow-md"
            onClick={() => onOpen(card)}
          >
            <img src={cardArt(card)} alt="" draggable={false} className="w-full rounded-sm" />
            <span className="sr-only">
              {info?.name} ({info && suitName(info.suit)}), read the card
            </span>
          </button>
        </li>
      );
    })}
  </ul>
);
