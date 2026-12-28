import { type CultSummary, GARDENS_TRACK, type SeatView, type Suit } from '@root/engine';
import type { ReactNode } from 'react';
import { count, suitName } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { Ends } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Revealed, revealedBy } from '../../ui/board/Revealed.tsx';
import { Step } from '../../ui/board/Step.tsx';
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
    <div className="grid min-h-0 flex-1 grid-cols-[20.75rem_minmax(0,1fr)_9.5rem_5.75rem] @min-[66rem]:grid-cols-[30.5rem_minmax(0,1fr)_12.75rem_6.25rem] gap-1.5">
      <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
        <Phase phase="birdsong" now={phase}>
          <p className="board-brief w-full">
            <Step order="1st" /> Set the Outcast. <Step order="2nd" /> Discard the Lost Souls.{' '}
            <Step order="3rd" /> Conspire in Outcast clearings:
          </p>
          <div className="grid w-full grid-cols-[1fr_1.12fr] gap-x-1 gap-y-0.5">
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
          </div>
        </Phase>
        <Phase
          phase="daylight"
          now={phase}
          aside={revealedBy(seat).length > 0 ? <Revealed seat={seat} /> : 'Reveal a card for each'}
        >
          <Pairs>
            <BoardAction action="build">Build</BoardAction>
            <BoardAction action="recruit">Recruit</BoardAction>
            <BoardAction action="ritual">Score</BoardAction>
            <BoardAction action="sacrifice">
              <SuitIcon suit="bird" className="inline size-4 align-[-0.2em]" />
              <span className="sr-only"> Bird card:</span> Sacrifice
            </BoardAction>
          </Pairs>
        </Phase>
        <Phase phase="evening" now={phase} isLow aside={<Ends step="3rd" {...{ seat, draw, willDraw }} />}>
          <span className="board-brief w-full">
            <Step order="1st" /> Take back what you revealed.
          </span>
          <span className="flex w-full items-center gap-1">
            <BoardAction action="craft" step="2nd" className="flex-1">
              Craft
            </BoardAction>
            <MoveOn idle="End turn" isTurn={phase !== null} />
          </span>
        </Phase>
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

const Pairs = ({ children }: { children: ReactNode }) => (
  <div className="grid w-full grid-cols-[1.12fr_1fr] gap-x-1 gap-y-0.5">{children}</div>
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
    <div className="board-box relative isolate">
      <table
        aria-label="Gardens. Building one uncovers what a card of its suit scores."
        className="absolute inset-0 h-full w-full table-fixed text-center [--grow:0.8] @min-[66rem]:[--grow:0.86]"
      >
        <tbody>
          {SUITS.map((suit, row) => (
            <tr key={suit}>
              <th
                scope="row"
                className="w-14 pl-1.5 text-left font-heading text-xs @min-[66rem]:w-18 @min-[66rem]:text-sm"
              >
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
                <td key={i}>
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
      <PartText part="outcast" className="mt-0.5" />
    </BoardPart>
  );
}

/** The cards themselves lie beside the map, where everybody discards. */
function LostSouls({ seat }: { seat: SeatView }) {
  const cards = seat.piles.lostSouls?.cards ?? [];
  return (
    <BoardPart aria-label="Lost Souls" className="board-box px-1.5 pb-0.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-x-1">
        <Heading part="lostSouls" className="text-sm leading-5">
          Lost Souls
        </Heading>
        {cards.length > 0 ? <SuitCounts cards={cards} /> : <span className="text-muted">None</span>}
      </div>
      <div className="flex items-center justify-between gap-1">
        <PartText part="lostSouls" />
        <dl>
          <NextOutcast seat={seat} />
        </dl>
      </div>
    </BoardPart>
  );
}

function Acolytes({ seat }: { seat: SeatView }) {
  const shown = Math.min(seat.boxed, 6);
  return (
    <BoardPart
      aria-label="Acolytes"
      className="board-box flex items-center justify-between px-1.5 pb-0.5 text-xs"
    >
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
