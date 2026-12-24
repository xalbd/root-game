import { type CultSummary, GARDENS_TRACK, type SeatView, type Suit } from '@root/engine';
import type { ReactNode } from 'react';
import { count, suitName } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { DrawAndKeep } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Revealed, revealedBy } from '../../ui/board/Revealed.tsx';
import { spaceState, TrackSpace } from '../../ui/board/TrackSpace.tsx';
import { useAction } from '../../ui/board/useAsked.ts';
import { SuitIcon } from '../../ui/icons.tsx';
import { SuitCounts } from '../../ui/OwnCards.tsx';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import type { PanelProps } from '../types.ts';
import { NextOutcast } from './NextOutcast.tsx';
import { GARDENS, SUITS } from './words.ts';

/** The same parts as the printed board, side by side. */
export function CultBoard({ seat, phase, willDraw, onCard }: PanelProps) {
  const { costs, draw } = seat.summary as CultSummary;
  const warriors = seat.supply.warrior ?? 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[18rem_minmax(0,1fr)_7.75rem_6.5rem] @min-[60rem]:grid-cols-[22rem_minmax(0,1fr)_8.25rem_6.5rem] gap-1.5">
      <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
        <Phase phase="birdsong" now={phase} aside="paid with acolytes">
          <Row>
            <BoardAction action="battle">
              Battle <Cost n={costs.crusade} />
            </BoardAction>
            <BoardAction action="move">
              Move <Cost n={costs.crusade} />
            </BoardAction>
            <BoardAction action="convert">
              Convert <Cost n={costs.convert} />
            </BoardAction>
            <BoardAction action="sanctify">
              Sanctify <Cost n={costs.sanctify} />
            </BoardAction>
          </Row>
        </Phase>
        <Phase
          phase="daylight"
          now={phase}
          aside={revealedBy(seat).length > 0 ? <Revealed seat={seat} /> : 'a card for each'}
        >
          <Row>
            <BoardAction action="build">Build</BoardAction>
            <BoardAction action="recruit">Recruit</BoardAction>
            <BoardAction action="ritual">Score</BoardAction>
            <BoardAction action="sacrifice">
              <SuitIcon suit="bird" className="inline size-4 align-[-0.2em]" />
              <span className="sr-only"> Bird card:</span> Sacrifice
            </BoardAction>
          </Row>
        </Phase>
        <Phase phase="evening" now={phase}>
          <span className="flex w-full items-center gap-1.5">
            <BoardAction action="craft">Craft</BoardAction>
            <span className="flex-1">
              Then <DrawAndKeep {...{ seat, draw, willDraw }} />
            </span>
          </span>
        </Phase>
        <div className="board-box flex p-1 empty:hidden *:flex-1 *:justify-center">
          <MoveOn idle="End turn" isTurn={phase !== null} />
        </div>
      </div>
      <GardenTracks seat={seat} />
      <div className="flex min-h-0 flex-col justify-between gap-1">
        <Outcast seat={seat} />
        <LostSouls seat={seat} />
        <Acolytes seat={seat} />
      </div>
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
            count={warriors}
            label={`${count(warriors, 'warrior')} neither on the map nor acolytes`}
          />
        </BoardPart>
      </div>
    </div>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex w-full *:flex-auto @max-[66rem]:[&_.board-action]:px-1 @max-[66rem]:[&_.board-action]:text-xs @min-[66rem]:gap-1">
    {children}
  </div>
);

/** In acolytes. */
const Cost = ({ n }: { n: number }) => (
  <span className="whitespace-nowrap">
    <strong>{n}</strong>
    <WoodenIcon faction="cult" className="hidden size-3.5 align-[-0.15em] @min-[66rem]:inline" />
    <span className="sr-only"> {n === 1 ? 'acolyte' : 'acolytes'}</span>
  </span>
);

function GardenTracks({ seat }: { seat: SeatView }) {
  const { gardens } = seat.summary as CultSummary;
  const { points, extraDraw } = GARDENS_TRACK;
  return (
    <div className="board-box relative">
      <table
        aria-label="Gardens. Building one uncovers what a card of its suit scores."
        className="absolute inset-0 h-full w-full table-fixed text-center"
      >
        <caption className="sr-only">Gardens</caption>
        <tbody>
          {SUITS.map((suit, row) => (
            <tr key={suit}>
              <th scope="row" className="w-18 pl-1.5 text-left font-heading text-sm @max-[60rem]:text-xs">
                {row === 0 ? (
                  <Heading part="gardens" as="span">
                    Gardens
                  </Heading>
                ) : null}
                <span className="sr-only">{suitName(suit)}</span>
                <SuitIcon suit={suit} className="block size-5" />
              </th>
              {points.map((value, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the board
                <td key={i} className="@min-[60rem]:[--grow:1.16]">
                  <TrackSpace
                    seat={seat}
                    points={value}
                    piece={{ kind: 'building', name: GARDENS[suit] }}
                    label={`${suitName(suit)} garden ${i + 1}: a ${suit} card then scores ${count(value, 'point')}${i + 1 === extraDraw ? ', and you draw 1 more card every Evening' : ''}`}
                    state={spaceState(i, gardens[suit].built)}
                    extraCard={i + 1 === extraDraw}
                    isCurrent={i + 1 === gardens[suit].built}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Three spaces, with the marker on one of them. Before the game they are what is clicked. */
function Outcast({ seat }: { seat: SeatView }) {
  const { outcast, hated } = seat.summary as CultSummary;
  const { options } = useAction('outcast');
  const mark = hated ? 'Hated' : 'Outcast';
  const space = (suit: Suit) => {
    const option = options.find((o) => o.id === `outcast:${suit}`);
    const icon = (
      <SuitIcon suit={suit} className={`size-6 ${option || suit === outcast ? '' : 'opacity-35'}`} />
    );
    if (!option) return icon;
    return (
      <button
        type="button"
        aria-label={option.label}
        className="board-piece board-piece-can p-0.5"
        onClick={() => gesture({ type: 'pick', picks: { id: option.id } })}
      >
        {icon}
      </button>
    );
  };
  return (
    <BoardPart aria-label="Outcast" className="board-box px-1.5 pb-1 text-xs">
      <Heading part="outcast" className="text-sm leading-5">
        Outcast
      </Heading>
      <ul className="flex justify-between">
        {SUITS.map((suit) => (
          <li
            key={suit}
            className={`grid justify-items-center rounded px-1 ${suit === outcast ? 'bg-ink text-panel' : ''}`}
          >
            {space(suit)}
            <span className="text-[0.6875rem] leading-3.5 font-semibold">
              <span className="sr-only">{suitName(suit)} </span>
              {suit === outcast ? mark : '\u00a0'}
            </span>
          </li>
        ))}
      </ul>
    </BoardPart>
  );
}

/** The cards themselves lie beside the map, where everybody discards. */
function LostSouls({ seat }: { seat: SeatView }) {
  const cards = seat.piles.lostSouls?.cards ?? [];
  return (
    <BoardPart aria-label="Lost Souls" className="board-box px-1.5 pb-0.5 text-xs">
      <Heading part="lostSouls" className="text-sm leading-5">
        Lost Souls
      </Heading>
      <div className="flex items-center justify-between gap-1">
        {cards.length > 0 ? <SuitCounts cards={cards} /> : <span className="text-muted">None</span>}
      </div>
      <dl>
        <NextOutcast seat={seat} />
      </dl>
    </BoardPart>
  );
}

function Acolytes({ seat }: { seat: SeatView }) {
  const shown = Math.min(seat.boxed, 6);
  return (
    <BoardPart aria-label="Acolytes" className="board-box px-1.5 pb-0.5 text-xs">
      <Heading part="acolytes" className="text-sm leading-5">
        Acolytes <span className="font-sans font-bold">{seat.boxed}</span>
      </Heading>
      <div className="flex h-6 items-center">
        {shown === 0 && <span className="text-muted">None yet</span>}
        {Array.from({ length: shown }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: they are all alike
          <span key={i} className={i > 0 && shown > 4 ? '-ml-1.5' : ''}>
            <WoodenIcon faction={seat.faction} className="size-6" />
          </span>
        ))}
      </div>
    </BoardPart>
  );
}
