import { type AllianceSummary, type SeatView, SYMPATHY_TRACK } from '@root/engine';
import { askForPile } from '../../lib/details.ts';
import { actionSpot } from '../../lib/drop.ts';
import { count, suitName } from '../../lib/names.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { DrawAndKeep } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { ExtraCardMark, spaceState, TrackSpace } from '../../ui/board/TrackSpace.tsx';
import { CardBack } from '../../ui/CardBack.tsx';
import { SuitIcon } from '../../ui/icons.tsx';
import { SuitCounts } from '../../ui/OwnCards.tsx';
import { useDrop } from '../../ui/useDrag.ts';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import type { PanelProps } from '../types.ts';
import { SUITS } from './Strip.tsx';

/** The same parts as the printed board, side by side. */
export function AllianceBoard({ seat, phase, willDraw, onCard }: PanelProps) {
  const { operationsLeft, draw } = seat.summary as AllianceSummary;
  const warriors = seat.supply.warrior ?? 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[6.25rem_minmax(0,1fr)_9.25rem] gap-1.5 @min-[66rem]:grid-cols-[7rem_minmax(0,1fr)_12rem]">
      <div className="flex min-h-0 flex-col gap-1.5">
        <Supporters seat={seat} />
        <BoardPart aria-label="Supply" className="board-box flex items-center justify-evenly px-1.5 py-0.5">
          <Heading part="supply" className="text-sm">
            Supply
          </Heading>
          <BoardPiece
            seat={seat.seat}
            faction={seat.faction}
            piece="warrior"
            count={warriors}
            label={`${count(warriors, 'warrior')} neither on the map nor officers`}
          />
        </BoardPart>
      </div>
      <div className="flex min-h-0 flex-col justify-between">
        <div className="grid grid-cols-[1.5fr_1fr_1.1fr] gap-1.5">
          <Phase phase="birdsong" now={phase} aside="Any number of times">
            <div className="grid w-full gap-0.5">
              <BoardAction action="revolt" step="1st">
                Revolt
              </BoardAction>
              <BoardAction action="spread" step="2nd">
                Spread sympathy
              </BoardAction>
            </div>
          </Phase>
          <Phase phase="daylight" now={phase} aside="Any order">
            <div className="grid w-full gap-0.5">
              <BoardAction action="craft">Craft</BoardAction>
              <BoardAction action="mobilize">Mobilize</BoardAction>
              <BoardAction action="train">Train</BoardAction>
            </div>
          </Phase>
          <Phase phase="evening" now={phase}>
            <div className="grid w-full grid-cols-[auto_1fr] gap-x-1 gap-y-0.5">
              <div className="col-span-2 flex min-w-0 items-center">
                <Step order="1st" />
                <Officers seat={seat} left={operationsLeft} />
              </div>
              <BoardAction action="move">Move</BoardAction>
              <BoardAction action="recruit">Recruit</BoardAction>
              <BoardAction action="battle">Battle</BoardAction>
              <BoardAction action="organize">Organize</BoardAction>
              <div className="col-span-2 flex items-center">
                <Step order="2nd" />
                <span className="flex-1 first-letter:uppercase">
                  <DrawAndKeep {...{ seat, draw, willDraw }} />
                </span>
                <MoveOn idle="End turn" isTurn={phase !== null} />
              </div>
            </div>
          </Phase>
        </div>
        <SympathyTrack seat={seat} />
      </div>
      <div className="flex min-h-0 flex-col gap-1.5">
        <Bases seat={seat} />
        <CraftedBox seat={seat} onCard={onCard} />
      </div>
    </div>
  );
}

/** A face-down stack. Putting a card on it mobilizes that card. */
function Supporters({ seat }: { seat: SeatView }) {
  const { capacity } = seat.summary as AllianceSummary;
  const { count: held = 0, cards } = seat.piles.supporters ?? {};
  const drop = useDrop(actionSpot('mobilize'));
  const backs = Array.from({ length: Math.min(held, 3) }, (_, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: backs of cards
    <span key={i} className="absolute" style={{ left: i * 5, top: i * 4 }}>
      <CardBack className="h-17 w-12 rounded-md shadow" />
    </span>
  ));
  return (
    <BoardPart
      {...drop}
      aria-label="Supporters"
      className="board-box flex flex-1 flex-col items-center justify-between px-1 pb-1.5 text-xs"
    >
      <Heading part="supporters" className="text-sm leading-5">
        Supporters
      </Heading>
      <p title={capacity === null ? 'With a base there is no limit' : 'More fit once you have a base'}>
        {held}
        {capacity !== null && ` of ${capacity}`}
      </p>
      {cards ? (
        <>
          <button
            type="button"
            aria-label="Look at your supporters"
            className="relative h-19 w-16 cursor-pointer"
            onClick={() => askForPile('supporters')}
          >
            {backs}
          </button>
          <SuitCounts cards={cards} />
          <p className="text-[0.6875rem] tracking-tight whitespace-nowrap text-muted">Only you see which</p>
        </>
      ) : (
        <>
          <div className="relative h-19 w-16">{backs}</div>
          <p className="text-center text-[0.6875rem] text-muted">Only their player sees which</p>
        </>
      )}
    </BoardPart>
  );
}

function Bases({ seat }: { seat: SeatView }) {
  return (
    <BoardPart aria-label="Bases" className="board-box px-1.5 pt-0.5 pb-1">
      <div className="flex items-center justify-between gap-1 pr-1">
        <Heading part="bases" className="text-sm">
          Bases
        </Heading>
        {SUITS.map((suit) => {
          const name = `base-${suit}`;
          const isLeft = (seat.supply[name] ?? 0) > 0;
          return (
            <span key={suit} className="board-slot relative grid size-9 place-content-center">
              {isLeft ? (
                <BoardPiece
                  seat={seat.seat}
                  faction={seat.faction}
                  piece={{ kind: 'building', name }}
                  label={`${suitName(suit)} base: on the map, it draws 1 more card every Evening`}
                  className="size-8"
                />
              ) : (
                <span title={`The ${suitName(suit)} base is on the map`}>
                  <SuitIcon suit={suit} className="size-6 opacity-50" />
                  <span className="sr-only">The {suitName(suit)} base is on the map</span>
                </span>
              )}
              <ExtraCardMark />
            </span>
          );
        })}
      </div>
      <PartText part="bases" className="mt-0.5" />
    </BoardPart>
  );
}

/** Each turns away once its operation is done. Putting a card on them trains another. */
function Officers({ seat, left }: { seat: SeatView; left: number | null }) {
  const drop = useDrop(actionSpot('train'));
  const ready = left ?? seat.boxed;
  return (
    <BoardPart {...drop} aria-label="Officers" className="flex h-7 min-w-0 flex-1 items-center gap-1 text-xs">
      <Heading part="officers" className="text-sm">
        Officers
      </Heading>
      <span aria-hidden="true" className="board-brief">
        1 action each
      </span>
      <span className="sr-only">
        {seat.boxed}
        {left !== null && `, operations left: ${left}`}
      </span>
      {seat.boxed === 0 && <span className="text-muted">None yet</span>}
      {Array.from({ length: seat.boxed }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: they are all alike
          key={i}
          className={`min-w-0 ${i < ready ? '' : 'opacity-35'}`}
        >
          <WoodenIcon faction={seat.faction} className="size-7" />
        </span>
      ))}
    </BoardPart>
  );
}

function SympathyTrack({ seat }: { seat: SeatView }) {
  const { sympathy } = seat.summary as AllianceSummary;
  const { cost: costs, points: allPoints } = SYMPATHY_TRACK;
  return (
    <BoardPart aria-label="Sympathy" className="board-box flex items-center py-0.5 pr-1 pl-2">
      <div className="w-36 pr-1 @min-[66rem]:w-52">
        <Heading part="sympathy" className="text-sm leading-4">
          Sympathy
        </Heading>
        <PartText part="sympathy" />
      </div>
      <ol className="flex flex-1">
        {allPoints.map((points, i) => {
          const cost = count(costs[i] ?? 0, 'card');
          const isFirst = costs[i] !== costs[i - 1];
          const isLast = costs[i] !== costs[i + 1];
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the board
            <li key={i} className="flex-1 text-center">
              <span
                aria-hidden="true"
                className={`track-cost ${isFirst ? 'track-cost-first' : ''} ${isLast ? 'track-cost-last' : ''}`}
              >
                {isFirst && <span>{cost}</span>}
              </span>
              <TrackSpace
                {...{ seat, points }}
                piece={{ kind: 'token', name: 'sympathy' }}
                label={`Sympathy: costs ${cost.replace('card', 'supporter')}, scores ${count(points, 'point')}`}
                state={spaceState(i, sympathy.placed)}
              />
            </li>
          );
        })}
      </ol>
    </BoardPart>
  );
}
