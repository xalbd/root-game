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
import { Phase } from '../../ui/board/Phase.tsx';
import { PickCard } from '../../ui/board/PickCard.tsx';
import { ScrollList } from '../../ui/board/ScrollList.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { spaceState, TrackSpace } from '../../ui/board/TrackSpace.tsx';
import { useAction, useAsked } from '../../ui/board/useAsked.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { useLookingOnly } from '../../ui/lookingOnly.ts';
import { useDrop } from '../../ui/useDrag.ts';
import type { PanelProps } from '../types.ts';
import { OrderSuit } from './OrderSuit.tsx';
import { STUCK } from './StuckMark.tsx';
import { COLUMNS, LEADERS } from './words.ts';

const columns = Object.keys(COLUMNS) as Column[];
const HOW: Record<Column, string> = {
  recruit: 'at a matching roost',
  move: 'from a matching clearing',
  battle: 'in a matching clearing',
  build: 'in a matching clearing you rule',
};

/** The same parts as the printed board, side by side. */
export function EyrieBoard({ seat, phase, willDraw, onCard }: PanelProps) {
  const { leader } = seat.summary as EyrieSummary;
  const { options } = useAction('chooseLeader');
  const warriors = seat.supply.warrior ?? 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[5.75rem_minmax(0,1fr)_12.25rem_6.5rem] grid-rows-[minmax(0,1fr)_auto] gap-1.5 @min-[60rem]:grid-cols-[9rem_minmax(0,1fr)_auto_13rem_8rem]">
      <div className="col-start-1 row-start-1 @min-[60rem]:row-end-3">
        <LeaderCard leader={leader} />
      </div>
      {options.length > 0 ? (
        <BoardPart
          aria-label="Choose your leader"
          className="col-start-2 -col-end-2 row-span-full flex min-h-0 justify-center gap-1.5"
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
          <div className="col-start-1 row-start-2 grid place-items-center @min-[60rem]:col-start-3">
            <BoardPiece
              seat={seat.seat}
              faction={seat.faction}
              piece="warrior"
              count={warriors}
              label={`${count(warriors, 'warrior')} not on the map`}
            />
          </div>
          <Turn {...{ seat, phase, willDraw }} />
        </>
      )}
      <div className="-col-start-2 row-span-full flex min-h-0 min-w-0">
        <CraftedBox seat={seat} onCard={onCard} />
      </div>
    </div>
  );
}

function Turn({ seat, phase, willDraw }: Pick<PanelProps, 'seat' | 'phase' | 'willDraw'>) {
  const { points, draw } = seat.summary as EyrieSummary;
  const { decision } = useAsked();
  const looking = useLookingOnly();
  const isResolved = decision?.kind === 'eyrie.end';
  // The first card has to be added, the second is up to the player.
  const hasAdded =
    decision?.kind === 'eyrie.add' && decision.options.some((o) => isNextStep(decision, o.action));
  return (
    <div className="-col-start-3 row-span-full flex min-h-0 flex-col justify-between gap-1">
      <Phase phase="birdsong" now={phase}>
        <span className="flex-1">{hasAdded ? 'Add 1 more?' : 'Add 1 or 2, at most 1 bird'}</span>
        <MoveOn isTurn={phase === 'birdsong'} />
      </Phase>
      <Phase phase="daylight" now={phase}>
        <BoardAction action="craft" className="flex-1" step="1st">
          Craft
        </BoardAction>
        <span className={`flex ${isResolved ? '' : 'w-full'}`}>
          {!isResolved && <Step order="2nd" />}
          {looking ? (
            <span className="board-action board-action-printed">Resolve the Decree</span>
          ) : (
            <MoveOn idle="Resolve the Decree" isTurn={phase !== null && phase !== 'birdsong'} />
          )}
        </span>
      </Phase>
      <Phase phase="evening" now={phase}>
        <span>
          Score {points}, <DrawAndKeep {...{ seat, draw, willDraw }} />
        </span>
      </Phase>
      <Turmoil seat={seat} />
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
      className="col-start-2 row-start-1 grid @min-[60rem]:col-end-4 min-h-0 grid-cols-4 gap-1.5"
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
          <li key={i} className={hasNames ? 'h-6 min-h-4.5 min-w-0 shrink' : ''}>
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
  const isLong = card !== null && name.length > 7;
  const words = `${name}, ${suitName(suit)}${done ? ', done' : stuck ? `, ${STUCK}` : ''}`;
  const edge = (
    <>
      <OrderSuit {...{ suit, done, stuck }} className="size-4.5" />
      {hasNames && (
        // A long name goes on two lines.
        <span
          className={
            isLong
              ? `${isTight ? 'truncate' : 'line-clamp-2'} min-w-0 flex-1 text-left text-[0.625rem] leading-[0.6875rem] tracking-tighter`
              : 'truncate'
          }
        >
          {card ? name : 'Vizier'}
        </span>
      )}
      <span className="sr-only">{words}</span>
    </>
  );
  const look = `relative flex ${hasNames ? 'h-full' : 'h-6'} w-full items-center rounded-t-md border border-b-0 border-[#23201a] ${isLong ? 'gap-0.75 pl-0.75' : 'gap-1.5 px-1'} text-xs font-semibold text-[#23201a] ${done ? 'bg-[#9fb4cf]' : 'bg-[#fffdf8]'}`;
  if (!card) {
    return (
      <span className={look} title={words}>
        {edge}
      </span>
    );
  }
  return (
    <button type="button" {...reads(card)} className={`${look} cursor-pointer`} onClick={() => onCard(card)}>
      {edge}
    </button>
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
      <ol className="flex flex-1">
        {ROOSTS_TRACK.points.map((points, i) => {
          const extraCard = ROOSTS_TRACK.extraDraws.includes(i + 1);
          const draws = extraCard ? ' and draws 1 more card' : '';
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the board
            <li key={i} className="flex-1 @min-[60rem]:[--grow:1.12]">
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
    <div className="board-box flex min-h-6 items-center px-1.5 text-xs">
      {options.length > 0 ? (
        <BoardAction action="turmoil" className="flex-1">
          Fall into turmoil{turmoilCost > 0 && `: −${turmoilCost}`}
        </BoardAction>
      ) : (
        <span title="If an order can't be carried out. One point for each bird card in the Decree.">
          Turmoil would cost <strong className="font-semibold">{count(turmoilCost, 'point')}</strong>
        </span>
      )}
    </div>
  );
}
