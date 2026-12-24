import { DUCHY_ICONS, type DuchySummary, type SeatView } from '@root/engine';
import type { ReactNode } from 'react';
import { count, upper, warriors } from '../../lib/names.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { DrawAndKeep } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Revealed, revealedBy } from '../../ui/board/Revealed.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { spaceState, TrackSpace } from '../../ui/board/TrackSpace.tsx';
import { CardIcon } from '../../ui/icons.tsx';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import type { PanelProps } from '../types.ts';
import { Ministers } from './Ministers.tsx';

/** The same parts as the printed board, side by side, with the ministers in reach. */
export function DuchyBoard({ seat, phase, willDraw, onCard }: PanelProps) {
  const { recruit, draw, turn } = seat.summary as DuchySummary;
  const left = seat.supply.warrior ?? 0;
  const isActing = turn !== null && turn.actionsLeft > 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[13rem_minmax(0,1fr)_8.5rem_6rem] @min-[54rem]:grid-cols-[13rem_minmax(0,1fr)_8.75rem_6rem] gap-1.5 @min-[60rem]:grid-cols-[15rem_minmax(0,1fr)_10rem_6.5rem]">
      <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
        <Phase phase="birdsong" now={phase}>
          Place {warriors(recruit)} in the Burrow
        </Phase>
        <Phase
          phase="daylight"
          now={phase}
          aside={
            revealedBy(seat).length > 0 ? <Revealed seat={seat} /> : turn && <Left n={turn.actionsLeft} />
          }
        >
          <div className="grid w-full grid-cols-[1fr_0.9fr_1.35fr] @min-[54rem]:grid-cols-[1.2fr_1.05fr_1fr] gap-x-1 gap-y-0.5">
            <BoardAction action="build" step="1st">
              Build
            </BoardAction>
            <BoardAction action="recruit">Recruit</BoardAction>
            <BoardAction action="move">Move</BoardAction>
            <BoardAction action="battle">Battle</BoardAction>
            <BoardAction action="dig">Dig</BoardAction>
            <span className="flex items-center @max-[54rem]:-ml-2">
              <Step order="2nd" /> Ministers
            </span>
          </div>
        </Phase>
        <Phase phase="evening" now={phase}>
          <span className="flex w-full items-center gap-1.5">
            <BoardAction action="craft">Craft</BoardAction>
            <span className="flex-1">
              Then <DrawAndKeep {...{ seat, draw, willDraw }} />
            </span>
          </span>
        </Phase>
        <div className="board-box flex p-0.5 empty:hidden *:flex-1 *:justify-center">
          <MoveOn idle={isActing ? 'Go on to your ministers' : 'End turn'} isTurn={phase !== null} />
        </div>
      </div>
      <Ministers seat={seat} />
      <Tracks seat={seat} />
      <div className="flex min-h-0 flex-col gap-1.5">
        <CraftedBox seat={seat} onCard={onCard} />
        <BoardPart
          aria-label="Supply"
          className="board-box flex items-center justify-evenly px-1.5 pt-0.5 pb-1.5"
        >
          <Heading part="supply" className="text-sm">
            Supply
          </Heading>
          <BoardPiece
            seat={seat.seat}
            faction={seat.faction}
            piece="warrior"
            count={left}
            label={`${count(left, 'warrior')} neither on the map nor in the Burrow`}
          />
        </BoardPart>
      </div>
    </div>
  );
}

/** A dot for each action of the assembly. */
const Left = ({ n }: { n: number }) => (
  <>
    <span>
      Actions<span className="sr-only"> left: {n}</span>
    </span>
    {[0, 1].map((i) => (
      <span
        key={i}
        className={`size-3 rounded-full border-2 border-[#23201a] ${i < n ? 'bg-[#23201a]' : ''}`}
      />
    ))}
  </>
);

/** What each building brings once it stands on the map. */
function Tracks({ seat }: { seat: SeatView }) {
  const { built } = seat.summary as DuchySummary;
  const row = (
    name: 'citadel' | 'market' | 'tunnel',
    part: string,
    spaces: { gives: ReactNode; does: string }[],
  ) => (
    <BoardPart aria-label={upper(`${name}s`)} className="px-1.5">
      <Heading part={part} as="h4" className="text-sm leading-4.5">
        {upper(name)}s
      </Heading>
      <div className="flex justify-between">
        {spaces.map(({ gives, does }, i) => (
          <TrackSpace
            // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the board
            key={i}
            seat={seat}
            points={0}
            gives={gives}
            piece={{ kind: name === 'tunnel' ? 'token' : 'building', name }}
            label={`${upper(name)} ${i + 1}${does}`}
            state={spaceState(i, built[name])}
          />
        ))}
      </div>
    </BoardPart>
  );
  return (
    <div className="board-box grid min-h-0 content-evenly">
      {row(
        'citadel',
        'buildings',
        DUCHY_ICONS.citadel.map((n) => ({
          gives: (
            <>
              +{n}
              <WoodenIcon faction={seat.faction} className="inline size-3.5 align-[-0.15em]" />
            </>
          ),
          does: `: ${warriors(n)} more every Birdsong`,
        })),
      )}
      {row(
        'market',
        'buildings',
        DUCHY_ICONS.market.map((n) => ({
          gives: (
            <>
              +{n}
              <CardIcon className="inline h-3 align-[-0.1em]" />
            </>
          ),
          does: `: ${count(n, 'card')} more every Evening`,
        })),
      )}
      {row(
        'tunnel',
        'tunnels',
        [0, 1, 2].map(() => ({ gives: null, does: '' })),
      )}
    </div>
  );
}
