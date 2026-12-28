import { DUCHY_ICONS, type DuchySummary, type SeatView } from '@root/engine';
import type { ReactNode } from 'react';
import { count, upper, warriors } from '../../lib/names.ts';
import { ActionsLeft } from '../../ui/board/ActionsLeft.tsx';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { Ends } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Revealed, revealedBy } from '../../ui/board/Revealed.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { spaceState, TrackSpace } from '../../ui/board/TrackSpace.tsx';
import { CardIcon } from '../../ui/icons.tsx';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import type { PanelProps } from '../types.ts';
import { Ministers } from './Ministers.tsx';

/** In Daylight, before the ministers. */
const ACTIONS = 2;

/** The same parts as the printed board, side by side, with the ministers in reach. */
export function DuchyBoard({ seat, phase, willDraw, onCard }: PanelProps) {
  const { recruit, draw, turn } = seat.summary as DuchySummary;
  const left = seat.supply.warrior ?? 0;
  const isActing = turn !== null && turn.actionsLeft > 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[19.5rem_minmax(0,1fr)_8.5rem_5.25rem] gap-1.5 @min-[66rem]:grid-cols-[25rem_minmax(0,1fr)_8.75rem_6.5rem]">
      <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
        <Phase phase="birdsong" now={phase} isLow>
          Place {warriors(recruit)} in the Burrow, {recruit - 1} for citadels.
        </Phase>
        <Phase
          phase="daylight"
          now={phase}
          onward={isActing && <MoveOn isTurn={phase !== null} />}
          aside={
            revealedBy(seat).length > 0 ? (
              <Revealed seat={seat} />
            ) : (
              turn && <ActionsLeft n={turn.actionsLeft} />
            )
          }
        >
          <div className="flex w-full items-center gap-1">
            <span className="board-brief">
              <Step order="1st" /> Up to {ACTIONS} of these:
            </span>
            <BoardAction action="move">Move</BoardAction>
            <BoardAction action="battle">Battle</BoardAction>
            <BoardAction action="recruit" className="flex-1">
              Recruit
            </BoardAction>
          </div>
          <div className="grid w-full grid-cols-[1fr_1.5fr] gap-x-1">
            <BoardAction action="build">Build</BoardAction>
            <BoardAction action="dig">Dig</BoardAction>
          </div>
          <span className="board-brief flex-1">
            <Step order="2nd" /> Each swayed minister may act once. <Step order="3rd" /> Sway one more.
          </span>
        </Phase>
        <Phase phase="evening" now={phase} isLow aside={<Ends step="3rd" {...{ seat, draw, willDraw }} />}>
          <span className="board-brief w-full">
            <Step order="1st" /> Discard revealed birds, take back the rest.
          </span>
          <span className="flex w-full items-center">
            <BoardAction action="craft" step="2nd" className="flex-1">
              Craft
            </BoardAction>
            <MoveOn idle="End turn" isTurn={phase !== null && !isActing} />
          </span>
        </Phase>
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
