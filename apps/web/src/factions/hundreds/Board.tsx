import type { HoardTrack, HundredsSummary, SeatView } from '@root/engine';
import type { ReactNode } from 'react';
import { count } from '../../lib/names.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { Ends } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { useAction } from '../../ui/board/useAsked.ts';
import type { PanelProps } from '../types.ts';
import { Hoard, Oppress } from './Hoard.tsx';
import { MoodCard, MoodChoice } from './Moods.tsx';

/** The same parts as the printed board, side by side. */
export function HundredsBoard(props: PanelProps) {
  const { seat, onCard } = props;
  const { options } = useAction('mood');
  if (options.length > 0) {
    return (
      <div className="grid min-h-0 flex-1 grid-cols-[22rem_minmax(0,1fr)] gap-1.5 @min-[66rem]:grid-cols-[33.5rem_minmax(0,1fr)]">
        <Turn {...props} />
        <MoodChoice options={options} />
      </div>
    );
  }
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[28rem_minmax(0,5.25rem)_minmax(0,1fr)_5rem] gap-1.5 @min-[66rem]:grid-cols-[33.5rem_minmax(0,8.75rem)_minmax(0,1fr)_6.75rem]">
      <Turn {...props} />
      <MoodCard seat={seat} />
      <div className="flex min-h-0 flex-col gap-1">
        <Hoard seat={seat} />
        <Oppress seat={seat} />
      </div>
      <div className="flex min-h-0 flex-col gap-1.5">
        <CraftedBox seat={seat} onCard={onCard} />
        <Supply seat={seat} />
      </div>
    </div>
  );
}

function Turn({ seat, phase, willDraw }: PanelProps) {
  const { hoard, draw, day, mood } = seat.summary as HundredsSummary;
  const advance = mood === 'grandiose' ? '2nd' : '3rd';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
      <Phase phase="birdsong" now={phase} onward={<MoveOn isTurn={phase === 'birdsong'} />}>
        <p className="board-brief w-full">
          <Step order="1st" /> <b>Raze:</b> each mob removes all enemy buildings and tokens, and takes an item
          from a ruin there. Then the mob die adds a mob next to another. <Step order="2nd" /> <b>Recruit</b>{' '}
          {hoard.prowess.strength} with your warlord (your Prowess), and 1 per stronghold.{' '}
          <Step order="3rd" /> <b>Anoint:</b> if your warlord is off the map, a warrior takes their place.
          Without any, place the warlord anywhere. <Step order="4th" /> Choose a new <b>mood</b> without an
          item of your Hoard, or else Lavish.
        </p>
      </Phase>
      <Phase phase="daylight" now={phase}>
        <div className="flex w-full items-center gap-1">
          <BoardAction action="craft" step="1st" className="w-22 @min-[66rem]:w-27">
            Craft
          </BoardAction>
          {/* The other way round, but in the same place, when Grandiose. */}
          <DayStep step={advance === '3rd' ? '2nd' : '3rd'} track="command" {...{ day, seat }}>
            <DayAction isNow={day?.step !== 'prowess'} action="move" name="Move" />
            <DayAction isNow={day?.step !== 'prowess'} action="battle" name="Battle" />
            <BoardAction action="build" className="flex-1">
              Build
            </BoardAction>
          </DayStep>
        </div>
        <div className="flex w-full items-center gap-1">
          <DayStep step={advance} track="prowess" {...{ day, seat }}>
            <DayAction isNow={day?.step === 'prowess'} action="move" name="Move" says="with your warlord," />
            <DayAction isNow={day?.step === 'prowess'} action="battle" name="Battle" says="where they are." />
          </DayStep>
          <MoveOn isTurn={phase === 'daylight'} />
        </div>
      </Phase>
      <Phase phase="evening" now={phase} isLow aside={<Ends step="3rd" {...{ seat, draw, willDraw }} />}>
        <BoardAction action="incite" step="1st" className="flex-1">
          Incite
        </BoardAction>
        <Step order="2nd" /> Oppress
        <MoveOn idle="End turn" isTurn={phase === 'evening'} />
      </Phase>
    </div>
  );
}

function DayStep({
  step,
  track,
  day,
  seat,
  children,
}: {
  step: '2nd' | '3rd';
  track: HoardTrack;
  day: HundredsSummary['day'];
  seat: SeatView;
  children: ReactNode;
}) {
  const { strength } = (seat.summary as HundredsSummary).hoard[track];
  const isNow = day?.step === track;
  const isOver = day && !isNow && step === '2nd';
  return (
    <div className="flex flex-1 items-center gap-1">
      <Step order={step} />
      <span className="flex w-14.5 shrink-0 flex-col text-[0.6875rem] leading-3 font-semibold">
        <span className="flex flex-wrap items-center gap-x-0.5">
          <span>{track === 'command' ? 'Command' : 'Advance'}</span>
          <span className="font-bold">
            {isNow ? `${day.left} left` : isOver ? 'done' : `up to ${strength}`}
          </span>
        </span>
      </span>
      {children}
    </div>
  );
}

/** Both steps have a move and a battle. Those of the step that isn't on now are only printed there. */
const DayAction = ({
  isNow,
  action,
  name,
  says,
}: {
  isNow: boolean;
  action: string;
  name: string;
  says?: string;
}) => (
  <span className="flex items-center gap-0.5">
    {isNow ? (
      <BoardAction action={action}>{name}</BoardAction>
    ) : (
      <span aria-disabled="true" className="board-action">
        {name}
      </span>
    )}
    {says && <span className="board-brief">{says}</span>}
  </span>
);

function Supply({ seat }: { seat: SeatView }) {
  const left = (name: string) => seat.supply[name] ?? 0;
  const { warrior = 0 } = seat.supply;
  const own = { seat: seat.seat, faction: seat.faction, className: 'size-6.5' };
  return (
    <BoardPart aria-label="Supply" className="board-box px-1 pb-1.5">
      <Heading part="mobs" className="text-sm leading-5">
        Supply
      </Heading>
      <div className="flex items-end justify-between pr-1">
        <BoardPiece
          {...own}
          piece="warrior"
          count={warrior}
          label={`${count(warrior, 'warrior')} not on the map`}
        />
        <BoardPiece
          {...own}
          piece={{ kind: 'building', name: 'stronghold' }}
          count={left('stronghold')}
          label={`${count(left('stronghold'), 'stronghold')} left to build`}
        />
        <BoardPiece
          {...own}
          piece={{ kind: 'token', name: 'mob' }}
          count={left('mob')}
          label={`${count(left('mob'), 'mob')} left to place`}
        />
      </div>
    </BoardPart>
  );
}
