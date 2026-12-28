import {
  type CardId,
  type CardSuit,
  type Column,
  type EyrieSummary,
  findCard,
  type Leader,
  ROOSTS_TRACK,
} from '@root/engine';
import { cardArt } from '../../lib/art.ts';
import { isNextStep, marksFor, type Thing, thingOf } from '../../lib/choose.ts';
import { useHeld } from '../../lib/drag.ts';
import { count, suitName } from '../../lib/names.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { DrawAndKeep } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { PickCard } from '../../ui/board/PickCard.tsx';
import { ScrollList } from '../../ui/board/ScrollList.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { spaceState, TrackSpace } from '../../ui/board/TrackSpace.tsx';
import { TuckedCard } from '../../ui/board/TuckedCard.tsx';
import { useAction, useAsked } from '../../ui/board/useAsked.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { useDrop } from '../../ui/useDrag.ts';
import type { PanelProps } from '../types.ts';
import { OrderSuit } from './OrderSuit.tsx';
import { STUCK } from './StuckMark.tsx';
import { COLUMNS, LEADERS } from './words.ts';

const columns = Object.keys(COLUMNS) as Column[];
const HOW: Record<Column, string> = {
  recruit: 'in a matching clearing with a roost',
  move: 'from a matching clearing',
  battle: 'in a matching clearing',
  build: 'in a matching clearing you rule without a roost',
};

/** The same parts as the printed board, side by side. */
export function EyrieBoard({ seat, phase, willDraw, onCard }: PanelProps) {
  const { leader } = seat.summary as EyrieSummary;
  const { options } = useAction('chooseLeader');
  const warriors = seat.supply.warrior ?? 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[5.75rem_minmax(0,1fr)_16rem_6.75rem] grid-rows-[minmax(0,1fr)_auto] gap-1.5 @min-[66rem]:grid-cols-[9.75rem_minmax(0,1fr)_auto_22rem_7.75rem]">
      <div className="col-start-1 row-start-1 @min-[66rem]:row-end-3">
        <LeaderCard leader={leader} />
      </div>
      {options.length > 0 ? (
        <BoardPart
          aria-label="Choose your leader"
          className="col-start-2 -col-end-1 row-span-full flex min-h-0 justify-center gap-1.5"
        >
          {options.map((o) => {
            const id = o.id.replace('leader:', '') as Leader;
            const { name, viziers, ability } = LEADERS[id];
            const gives = `Viziers: ${viziers.map((v) => COLUMNS[v]).join(', ')}`;
            return (
              <PickCard key={o.id} option={o} art={cardArt(id)} name={name} gives={gives} text={ability} />
            );
          })}
        </BoardPart>
      ) : (
        <>
          <Decree {...{ seat, onCard }} />
          <RoostsTrack seat={seat} />
          {/* Below the leader, or beside the roosts where the leader takes the whole height. */}
          <div className="col-start-1 row-start-2 grid place-items-center @min-[66rem]:col-start-3">
            <BoardPiece
              seat={seat.seat}
              faction={seat.faction}
              piece="warrior"
              count={warriors}
              label={`${count(warriors, 'warrior')} not on the map`}
            />
          </div>
          <div className="-col-start-3 -col-end-1 row-span-full flex min-h-0 min-w-0 flex-col gap-1">
            <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_6.75rem] gap-1.5 @min-[66rem]:grid-cols-[minmax(0,1fr)_7.75rem]">
              <Turn {...{ seat, phase, willDraw }} />
              <div className="flex min-h-0 min-w-0">
                <CraftedBox seat={seat} onCard={onCard} />
              </div>
            </div>
            <Turmoil seat={seat} />
          </div>
        </>
      )}
    </div>
  );
}

function Turn({ seat, phase, willDraw }: Pick<PanelProps, 'seat' | 'phase' | 'willDraw'>) {
  const { points, draw } = seat.summary as EyrieSummary;
  const { decision } = useAsked();
  // The first card has to be added, the second is up to the player.
  const hasAdded =
    decision?.kind === 'eyrie.add' && decision.options.some((o) => isNextStep(decision, o.action));
  return (
    <div className="flex min-h-0 flex-col justify-between gap-1">
      <Phase phase="birdsong" now={phase}>
        <ol className="board-brief w-full">
          <li>
            <Step order="1st" /> With an empty hand, draw 1 card.
          </li>
          <li className="flex items-center">
            <Step order="2nd" />
            <span className="flex-1">
              {hasAdded ? 'Add 1 more?' : 'Add 1 or 2 cards to the Decree, at most 1 bird.'}
            </span>
            <MoveOn isTurn={phase === 'birdsong'} />
          </li>
          <li className="flex">
            <Step order="3rd" />
            <span>With no roost, place 1 and 3 warriors where the fewest are.</span>
          </li>
        </ol>
      </Phase>
      <Phase phase="daylight" now={phase} isLow>
        <span className="w-full">
          <BoardAction action="craft" step="1st">
            Craft
          </BoardAction>
        </span>
        <span className="flex w-full items-center">
          <Step order="2nd" />
          <span className="flex-1">Resolve the Decree, left to right: 1 action per card.</span>
          <MoveOn isTurn={phase !== null && phase !== 'birdsong'} />
        </span>
      </Phase>
      <Phase phase="evening" now={phase} isLow>
        <span>
          Score {points}, <DrawAndKeep {...{ seat, draw, willDraw }} />
        </span>
      </Phase>
    </div>
  );
}

function LeaderCard({ leader }: { leader: Leader | null }) {
  if (!leader) {
    return (
      <p className="grid aspect-[537/749] w-full place-content-center rounded-lg border-2 border-dashed border-white/60 text-center text-xs text-white">
        No leader
      </p>
    );
  }
  const { name, ability } = LEADERS[leader];
  return (
    <img
      src={cardArt(leader)}
      alt={`${name}. ${ability}`}
      {...reads(leader)}
      className="w-full rounded-md shadow"
    />
  );
}

/** Cards are tucked in from above. The column they are at is lit. */
function Decree({ seat, onCard }: Pick<PanelProps, 'seat' | 'onCard'>) {
  const { current } = seat.summary as EyrieSummary;
  return (
    <BoardPart
      aria-label="Decree"
      className="col-start-2 row-start-1 grid min-h-0 grid-cols-4 gap-1 @min-[66rem]:col-end-4"
    >
      {columns.map((column) => (
        <DecreeColumn key={column} {...{ seat, column, onCard }} isCurrent={column === current} />
      ))}
    </BoardPart>
  );
}

const ROOM_FOR_NAMES = 4;
function DecreeColumn({
  seat,
  column,
  isCurrent,
  onCard,
}: Pick<PanelProps, 'seat' | 'onCard'> & { column: Column; isCurrent: boolean }) {
  const place = thingOf({ at: 'pile', seat: seat.seat, pile: column });
  const drop = useDrop(place);
  const orders = (seat.summary as EyrieSummary).decree[column];
  const now = useForecast(place);
  const hasNames = orders.length <= ROOM_FOR_NAMES;
  return (
    <div {...drop} className="flex min-h-0 flex-col justify-end rounded-md">
      <ScrollList
        className={`px-1 ${hasNames ? 'flex flex-col-reverse' : 'relative flex flex-wrap-reverse gap-0.5 pb-0.5'}`}
      >
        {orders.map((order, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a column only grows, or is emptied
          <li key={i} className={hasNames ? 'h-6.5 min-h-4.5 min-w-0 shrink' : ''}>
            <Order {...order} {...{ hasNames, onCard }} isTight={orders.length === ROOM_FOR_NAMES} />
          </li>
        ))}
      </ScrollList>
      <BoardAction
        action={column}
        place={place}
        className={`decree-column ${isCurrent ? 'decree-now' : ''}`}
        note={now?.obstacle}
      >
        <span className="grid flex-1 text-center leading-tight">
          <span className="font-heading text-sm leading-4.5">{COLUMNS[column]}</span>
          <span className="text-[0.6875rem] leading-3 font-normal text-balance whitespace-normal">
            {now ? (now.obstacle ? '✕ Not possible now' : '✓ Possible now') : HOW[column]}
          </span>
        </span>
      </BoardAction>
    </div>
  );
}

/** Whether the card that is being added could be carried out here as things stand. Null while there is no such card. */
function useForecast(place: Thing): { obstacle: string | undefined } | null {
  const { decision, draft } = useAsked();
  const held = useHeld((s) => s.held?.grab.thing);
  if (!decision) return null;
  const { chosen } = marksFor(decision, draft);
  const option = decision.options.find((o) => {
    const card =
      o.action === 'addToDecree' && o.to && thingOf(o.to) === place && o.subject && thingOf(o.subject);
    return card && (card === held || chosen.has(card));
  });
  return option ? { obstacle: option.obstacle } : null;
}

interface OrderProps {
  card: CardId | null;
  suit: CardSuit;
  done: boolean;
  stuck: boolean;
  hasNames: boolean;
  /** The edges may be too low for two lines. */
  isTight: boolean;
  onCard: (card: CardId) => void;
}
/** The top edge of a card, which is what shows of it. */
function Order({ card, suit, done, stuck, hasNames, isTight, onCard }: OrderProps) {
  const name = (card && findCard(card)?.name) ?? 'Loyal Vizier';
  return (
    <TuckedCard
      {...{ card, hasNames, isTight }}
      name={card ? name : 'Vizier'}
      words={`${name}, ${suitName(suit)}${done ? ', done' : stuck ? `, ${STUCK}` : ''}`}
      suit={{ node: <OrderSuit {...{ suit, done, stuck }} className="size-4.5" />, done }}
      onClick={card ? () => onCard(card) : undefined}
    />
  );
}

function RoostsTrack({ seat }: Pick<PanelProps, 'seat'>) {
  const placed = ROOSTS_TRACK.points.length - (seat.supply.roost ?? 0);
  return (
    <BoardPart
      aria-label="Roosts"
      className="board-box col-start-2 row-start-2 flex items-center py-1 pr-1 pl-2"
    >
      <Heading part="roosts" className="w-13 text-sm">
        Roosts
      </Heading>
      <ol className="flex flex-1 [--grow:0.94]">
        {ROOSTS_TRACK.points.map((points, i) => {
          const extraCard = ROOSTS_TRACK.extraDraws.includes(i + 1);
          const draws = extraCard ? ' and draws 1 more card' : '';
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the board
            <li key={i} className="flex-1">
              <TrackSpace
                {...{ seat, points, extraCard }}
                piece={{ kind: 'building', name: 'roost' }}
                label={`Roost ${i + 1}: with it, every Evening scores ${count(points, 'point')}${draws}`}
                state={spaceState(i, placed)}
                isCurrent={i === placed - 1}
              />
            </li>
          );
        })}
      </ol>
    </BoardPart>
  );
}

/** Its price, until an order can't be carried out. */
function Turmoil({ seat }: Pick<PanelProps, 'seat'>) {
  const { turmoilCost } = seat.summary as EyrieSummary;
  const { options } = useAction('turmoil');
  return (
    <BoardPart aria-label="Turmoil" className="board-box relative px-1.5 pt-0.5 pb-1">
      <div className="flex items-center gap-1.5 text-xs">
        <Heading part="turmoil" className="text-sm leading-4.5">
          Turmoil
        </Heading>
        <PartText part="turmoil" className="flex-1" />
        {options.length > 0 ? (
          <BoardAction action="turmoil">
            Fall into turmoil{turmoilCost > 0 && `: −${turmoilCost}`}
          </BoardAction>
        ) : (
          <span title="One point for each bird card in the Decree.">
            Would cost <strong className="font-semibold">{count(turmoilCost, 'point')}</strong>
          </span>
        )}
      </div>
      <ol className="board-brief">
        {TURMOIL.map(([name, text], i) => (
          <li key={name} className="mr-1.5 inline">
            <Step order={(['1st', '2nd', '3rd', '4th'] as const)[i] ?? '4th'} />
            <strong className="font-semibold">{name}:</strong> {text}
          </li>
        ))}
      </ol>
    </BoardPart>
  );
}

const TURMOIL = [
  ['Humiliate', 'lose 1 point per bird in the Decree, Viziers too.'],
  ['Purge', 'discard the Decree except the Viziers.'],
  ['Depose', 'replace your leader and the Viziers.'],
  ['Rest', 'go to Evening.'],
];
