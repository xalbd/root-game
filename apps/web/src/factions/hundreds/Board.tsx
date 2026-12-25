import type { HoardTrack, HundredsSummary, SeatView } from '@root/engine';
import type { ReactNode } from 'react';
import { count } from '../../lib/names.ts';
import { ActionDots } from '../../ui/board/ActionDots.tsx';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { DrawAndKeep } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { useAction } from '../../ui/board/useAsked.ts';
import type { PanelProps } from '../types.ts';
import { Hoard, Oppress } from './Hoard.tsx';
import { MoodCard, MoodChoice } from './Moods.tsx';

const STRONGHOLDS = 6;

/** The same parts as the printed board, side by side. */
export function HundredsBoard(props: PanelProps) {
  const { seat, onCard } = props;
  const { options } = useAction('mood');
  if (options.length > 0) {
    return (
      <div className="grid min-h-0 flex-1 grid-cols-[14.5rem_minmax(0,1fr)] gap-1.5 @min-[60rem]:grid-cols-[16.5rem_minmax(0,1fr)]">
        <Turn {...props} />
        <MoodChoice options={options} />
      </div>
    );
  }
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[14.5rem_minmax(0,8.5rem)_minmax(0,1fr)_6.75rem] gap-1.5 @min-[60rem]:grid-cols-[16.5rem_minmax(0,8.75rem)_minmax(0,1fr)_7.25rem]">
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
  const strongholds = STRONGHOLDS - (seat.supply.stronghold ?? 0);
  const advance = mood === 'grandiose' ? '2nd' : '3rd';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
      <Phase phase="birdsong" now={phase}>
        <span
          className="flex-1"
          // Everything before the mood happens by itself, and the button beside it needs the room.
          title={`Raze with your mobs. Recruit ${hoard.prowess.strength} with your warlord, and 1 at each stronghold.`}
        >
          {phase === 'birdsong'
            ? 'New mood'
            : `Raze, recruit ${hoard.prowess.strength}${strongholds > 0 ? ` + ${strongholds}` : ''}, new mood`}
        </span>
        <MoveOn isTurn={phase === 'birdsong'} />
      </Phase>
      <Phase phase="daylight" now={phase}>
        <div className="tight-actions flex w-full flex-col gap-0.5">
          <div className="flex gap-1">
            <BoardAction action="craft" step="1st" className="flex-1">
              Craft
            </BoardAction>
            <MoveOn isTurn={phase === 'daylight'} />
          </div>
          {/* The other way round, but in the same place, when Grandiose. */}
          <DayStep step={advance === '3rd' ? '2nd' : '3rd'} track="command" {...{ day, seat }}>
            <DayAction isNow={day?.step !== 'prowess'} action="move" name="Move" />
            <DayAction isNow={day?.step !== 'prowess'} action="battle" name="Battle" />
            <BoardAction action="build" className="flex-1">
              Build
            </BoardAction>
          </DayStep>
          <DayStep step={advance} track="prowess" {...{ day, seat }}>
            <DayAction isNow={day?.step === 'prowess'} action="move" name="Move" />
            <DayAction isNow={day?.step === 'prowess'} action="battle" name="Battle" />
          </DayStep>
        </div>
      </Phase>
      <Phase
        phase="evening"
        now={phase}
        aside={
          <span>
            Oppress, <DrawAndKeep {...{ seat, draw, willDraw }} />
          </span>
        }
      >
        <span className="flex w-full gap-1 *:flex-1 *:justify-center">
          <BoardAction action="incite">Incite</BoardAction>
          <MoveOn idle="End turn" isTurn={phase === 'evening'} />
        </span>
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
  return (
    <div className="flex items-center gap-1">
      <Step order={step} />
      <span className="flex w-14.5 shrink-0 flex-col text-[0.6875rem] leading-3 font-semibold">
        <span className="flex flex-wrap items-center gap-x-0.5">
          <ActionDots
            label={track === 'command' ? 'Command' : 'Advance'}
            left={isNow ? day.left : strength}
            of={Math.max(strength, isNow ? day.left : 0)}
          />
        </span>
      </span>
      {children}
    </div>
  );
}

/** Both steps have a move and a battle. Those of the step that isn't on now are only printed there. */
const DayAction = ({ isNow, action, name }: { isNow: boolean; action: string; name: string }) =>
  isNow ? (
    <BoardAction action={action} className="flex-1">
      {name}
    </BoardAction>
  ) : (
    <span aria-disabled="true" className="board-action flex-1">
      {name}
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
