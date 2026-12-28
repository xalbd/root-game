import type { AutomatonSummary, CardSuit, FactionId, SeatView } from '@root/engine';
import type { ComponentType } from 'react';
import { count } from '../../lib/names.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { ScrollList } from '../../ui/board/ScrollList.tsx';
import { reads } from '../../ui/CardZoom.tsx';
import type { PanelProps } from '../types.ts';
import { cardsOf } from './choice.ts';
import { summaryOf } from './order.ts';
import { type Line, type Other, turnOf } from './turns.ts';

interface Layout {
  /** The widths of its parts. */
  columns: string;
  /** Leaves room for the Evening below its Daylight. */
  hasShortDaylight: boolean;
  suitIn: (seat: SeatView) => CardSuit | null;
  /** What decides its turn. */
  Order: ComponentType<PanelProps>;
  /** What the bot has. */
  State: ComponentType<PanelProps>;
}

/** What decides its turn, what that makes of the turn, what the bot has, and how it was set up. */
export const botBoard =
  ({ columns, hasShortDaylight, suitIn, Order, State }: Layout): ComponentType<PanelProps> =>
  (props) => {
    const { seat, phase, onCard } = props;
    const summary = summaryOf(seat);
    const turn = turnOf(seat.faction, summary, suitIn(seat));
    const part = (name: 'birdsong' | 'daylight' | 'evening') => (
      <Phase phase={name} now={phase}>
        <Steps lines={turn[name]} now={phase === name ? summary.step : null} />
        {name === 'daylight' && turn.others && <Others others={turn.others} />}
      </Phase>
    );
    return (
      <div className={`grid min-h-0 flex-1 gap-1.5 ${columns}`}>
        <Order {...props} />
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

function Steps({ lines, now }: { lines: Line[]; now: string | null }) {
  return (
    <ol className="grid w-full gap-px text-[0.6875rem] leading-3.25">
      {lines.map(({ step, law, text, tie }, i) => (
        <li
          key={text}
          aria-current={step === now ? 'step' : undefined}
          title={`Law of Rootbotics ${law}`}
          className={`-mx-1 grid ${lines.length > 9 ? 'grid-cols-[0.875rem_1fr]' : 'grid-cols-[0.625rem_1fr]'} rounded-sm px-0.5 ${step === now ? 'bg-ink font-semibold text-panel' : ''}`}
        >
          <span aria-hidden="true" className="font-semibold">
            {i + 1}
          </span>
          <span>
            {text}
            {tie && <em className="block text-[0.625rem] leading-2.75 opacity-80">{tie}</em>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** What the same part of the turn has for other order cards. */
const Others = ({ others }: { others: Other[] }) => (
  <ul className="grid w-full gap-px text-[0.625rem] leading-2.75 text-muted">
    {others.map(({ name, text }) => (
      <li key={name}>
        <strong className="font-semibold">{name}:</strong> {text}
      </li>
    ))}
  </ul>
);

function HowItPlays({ bot, summary }: { bot: FactionId; summary: AutomatonSummary }) {
  return (
    <BoardPart aria-label="Difficulty and traits" className="board-box flex max-h-60 flex-col px-1.5 pb-1.5">
      <Heading part="traits" className="text-center text-sm leading-5">
        Difficulty{summary.traits.length > 0 && `, ${count(summary.traits.length, 'trait')}`}
      </Heading>
      <ScrollList className="relative grid auto-rows-max content-start gap-0.5">
        {cardsOf(bot, summary).map(({ id, name, text, card }) => (
          <li
            key={id}
            title={card ? undefined : text}
            {...(card && reads(card))}
            className="rounded-sm border border-[#23201a] bg-[#fffdf8] px-1 text-[0.625rem] leading-2.75 text-[#23201a]"
          >
            <strong className="block text-xs leading-4 font-semibold">{name}</strong>
            {card ? text : <span className="sr-only">: {text}</span>}
          </li>
        ))}
      </ScrollList>
    </BoardPart>
  );
}
