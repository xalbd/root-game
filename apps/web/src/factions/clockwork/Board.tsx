import {
  type AutomatonSummary,
  type CardId,
  type FactionId,
  findCard,
  ORDER,
  type SeatView,
} from '@root/engine';
import type { ComponentType } from 'react';
import { cardArt, cardBackArt } from '../../lib/art.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { ScrollList } from '../../ui/board/ScrollList.tsx';
import { reads } from '../../ui/CardZoom.tsx';
import type { PanelProps } from '../types.ts';
import { cardsOf } from './choice.ts';
import { type Line, turnOf } from './turns.ts';

export const summaryOf = (seat: SeatView) => seat.summary as unknown as AutomatonSummary;
export const orderOf = (seat: SeatView): CardId | null => seat.piles[ORDER]?.cards?.[0] ?? null;

/** The order card, what it makes of the turn, what the bot has, and how it was set up. */
export const botBoard =
  (State: ComponentType<PanelProps>, columns: string, hasShortDaylight: boolean): ComponentType<PanelProps> =>
  (props) => {
    const { seat, phase, onCard } = props;
    const order = orderOf(seat);
    const summary = summaryOf(seat);
    const turn = turnOf(seat.faction, summary, (order && findCard(order)?.suit) || null);
    const part = (name: 'birdsong' | 'daylight' | 'evening') => (
      <Phase phase={name} now={phase}>
        <Steps lines={turn[name]} now={phase === name ? summary.step : null} />
      </Phase>
    );
    return (
      <div className={`grid min-h-0 flex-1 gap-1.5 ${columns}`}>
        <OrderCard card={order} isUsed={!!phase && phase !== 'birdsong'} onCard={onCard} />
        <div className="flex min-h-0 flex-col justify-between gap-1">
          {part('birdsong')}
          {!hasShortDaylight && part('evening')}
        </div>
        <div className="flex min-h-0 flex-col justify-between gap-1">
          {part('daylight')}
          {hasShortDaylight && part('evening')}
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-1.5">
          <State {...props} />
        </div>
        <div className="flex min-h-0 flex-col gap-1.5">
          <HowItPlays bot={seat.faction} summary={summary} />
          <CraftedBox seat={seat} onCard={onCard} />
        </div>
      </div>
    );
  };

interface OrderProps {
  card: CardId | null;
  /** This turn's has gone where it goes. */
  isUsed: boolean;
  onCard: (card: CardId) => void;
}
function OrderCard({ card, isUsed, onCard }: OrderProps) {
  const name = card && (findCard(card)?.name ?? card);
  return (
    <BoardPart
      aria-label="Order card"
      className="board-box flex min-h-0 flex-col items-center gap-1 px-1.5 pb-1.5"
    >
      <Heading part="order" className="text-sm leading-5">
        Order card
      </Heading>
      {card ? (
        <button type="button" className="cursor-pointer" {...reads(card)} onClick={() => onCard(card)}>
          <img src={cardArt(card)} alt={name ?? ''} className="w-full rounded-md shadow" />
        </button>
      ) : (
        <>
          <img src={cardBackArt} alt="" className="w-full rounded-md opacity-45 grayscale" />
          <p className="text-center text-[0.6875rem] leading-3.25">
            {isUsed ? 'Already used this turn' : 'Revealed when its turn begins'}
          </p>
        </>
      )}
    </BoardPart>
  );
}

function Steps({ lines, now }: { lines: Line[]; now: string | null }) {
  return (
    <ol className="grid w-full gap-px text-[0.6875rem] leading-3.25">
      {lines.map(({ step, law, text }, i) => (
        <li
          key={text}
          aria-current={step === now ? 'step' : undefined}
          title={`Law of Rootbotics ${law}`}
          className={`-mx-1 grid grid-cols-[0.625rem_1fr] rounded-sm px-0.5 ${step === now ? 'bg-ink font-semibold text-panel' : ''}`}
        >
          <span aria-hidden="true" className="font-semibold">
            {i + 1}
          </span>
          {text}
        </li>
      ))}
    </ol>
  );
}

function HowItPlays({ bot, summary }: { bot: FactionId; summary: AutomatonSummary }) {
  return (
    <BoardPart aria-label="Difficulty and traits" className="board-box flex max-h-40 flex-col px-1.5 pb-1.5">
      <Heading part="traits" className="text-center text-sm leading-5">
        Difficulty
      </Heading>
      <ScrollList className="relative grid auto-rows-max content-start gap-0.5">
        {cardsOf(bot, summary).map(({ id, name, text, card }) => (
          <li
            key={id}
            title={card ? undefined : text}
            {...(card && reads(card))}
            className="truncate rounded-sm border border-[#23201a] bg-[#fffdf8] px-1 text-xs leading-4 font-semibold text-[#23201a]"
          >
            {name}
            <span className="sr-only">: {text}</span>
          </li>
        ))}
      </ScrollList>
    </BoardPart>
  );
}
