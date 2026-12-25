import { COSTS, POST_POINTS, type RiverfolkSummary, SERVICES, type Service, type Suit } from '@root/engine';
import type { ReactNode } from 'react';
import { count, suitName } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { DrawAndKeep } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { spaceState, TrackSpace } from '../../ui/board/TrackSpace.tsx';
import { useAction } from '../../ui/board/useAsked.ts';
import { SuitIcon } from '../../ui/icons.tsx';
import type { PanelProps } from '../types.ts';
import { Purse, totalIn, type Whose } from './Purse.tsx';
import { ServiceIcon } from './ServiceIcon.tsx';
import { dividends, POSTS, SERVICE_LABELS, SUITS } from './words.ts';

/** The same parts as the printed board, side by side. */
export function RiverfolkBoard({ seat, others, phase, willDraw, onCard }: PanelProps) {
  const warriors = seat.supply.warrior ?? 0;
  const score = dividends(seat);
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[13.5rem_minmax(0,1fr)_11.5rem_6rem_6rem] @min-[60rem]:grid-cols-[14.5rem_minmax(0,1fr)_14.5rem_7.5rem_6.5rem] gap-1.5">
      <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
        <Phase phase="birdsong" now={phase}>
          <span className="flex w-full items-center gap-1" title="1 point for every 2 funds left by then">
            {score === null ? (
              'Funds score with a trade post placed'
            ) : (
              <>
                Funds score <LaurelIcon /> <strong>+{score}</strong> as it stands
              </>
            )}
          </span>
          <MoveOn isTurn={phase === 'birdsong'} />
        </Phase>
        <Phase phase="daylight" now={phase} aside="a fund for each">
          <Row>
            <BoardAction action="move">Move</BoardAction>
            <BoardAction action="battle">Battle</BoardAction>
            <BoardAction action="draw">Draw</BoardAction>
            <BoardAction action="recruit">Recruit</BoardAction>
          </Row>
          <Row>
            <BoardAction action="craft">Craft</BoardAction>
            <BoardAction action="export">Export</BoardAction>
            <BoardAction action="establish">
              Trade post <strong>2</strong>
              <span className="sr-only"> funds</span>
            </BoardAction>
          </Row>
        </Phase>
        <Phase phase="evening" now={phase}>
          <span className="flex w-full items-center gap-1.5">
            <span className="block flex-1 first-letter:uppercase">
              <DrawAndKeep {...{ seat, draw: 0, willDraw }} />, set costs
            </span>
            <MoveOn idle="End turn" isTurn={phase !== null && phase !== 'birdsong'} />
          </span>
        </Phase>
      </div>
      <Posts seat={seat} others={others} />
      <Services seat={seat} others={others} />
      <div className="grid min-h-0 content-between gap-1">
        {BOXES.map(({ box, name }) => (
          <BoardPart key={box} aria-label={name} className="board-box px-1.5 pb-1 text-xs">
            <Heading part={box} className="text-sm leading-5">
              {name} <span className="font-sans font-bold">{totalIn(seat, box) || ''}</span>
            </Heading>
            <div className="min-h-6">
              <Purse seat={seat} others={others} box={box} />
            </div>
          </BoardPart>
        ))}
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
            label={`${count(warriors, 'warrior')} neither on the map nor on a faction board`}
          />
        </BoardPart>
      </div>
    </div>
  );
}
const BOXES = [
  { box: 'payments', name: 'Payments' },
  { box: 'funds', name: 'Funds' },
  { box: 'committed', name: 'Committed' },
];

const Row = ({ children }: { children: ReactNode }) => (
  <div className="tight-actions flex w-full gap-1 *:flex-auto @min-[60rem]:gap-1.5">{children}</div>
);

/** Whoever craft with a space leave a warrior on it. */
function Posts({ seat, others }: Whose) {
  const { posts } = seat.summary as RiverfolkSummary;
  return (
    <div className="board-box relative isolate">
      <table
        aria-label="Trade posts. Placing one empties its space, which can then hold a fund to craft with."
        className="absolute inset-0 h-full w-full table-fixed text-center"
      >
        <tbody>
          {SUITS.map((suit) => (
            <PostRow key={suit} suit={suit} {...posts[suit]} seat={seat} others={others} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
function PostRow({ suit, empty, gone, seat, others }: Whose & { suit: Suit; empty: number; gone: number }) {
  const box = `track-${suit}`;
  const used = totalIn(seat, box);
  return (
    <tr>
      <th scope="row" className="w-15 pl-2 text-left @min-[60rem]:w-20 font-heading text-sm">
        {suit === 'fox' && (
          <Heading part="posts" as="span">
            Posts
          </Heading>
        )}
        <span className="sr-only">{suitName(suit)}</span>
        <span className="flex flex-wrap items-center gap-x-0.5 font-sans text-xs">
          <SuitIcon suit={suit} className="block size-5" />
          {used > 0 && <Purse seat={seat} others={others} box={box} size="size-4.5" />}
        </span>
      </th>
      {[0, 1, 2].map((i) => (
        <td key={i} className="relative @min-[60rem]:[--grow:1.16]">
          {/* The ones that left the game are the last to be of any use. */}
          <TrackSpace
            seat={seat}
            points={POST_POINTS}
            piece={{ kind: 'token', name: POSTS[suit] }}
            label={
              i < empty
                ? `Empty ${suit} space, to craft with${gone > i ? '. Its trade post is out of the game' : ''}`
                : `${suitName(suit)} trade post: costs 2 funds, scores ${POST_POINTS} points`
            }
            state={spaceState(i, empty)}
          />
        </td>
      ))}
    </tr>
  );
}

/** Three tracks with a marker on each. In the Evening and before the game, the other spaces are what is clicked. */
function Services({ seat, others }: Whose) {
  const { costs, hired } = seat.summary as RiverfolkSummary;
  const buyer = others.find((o) => o.seat === hired?.by);
  return (
    <BoardPart aria-label="Services" className="board-box flex flex-col px-1.5 pb-1 text-xs">
      <Heading part="services" className="text-sm leading-5">
        Services
      </Heading>
      <ul className="grid flex-1 content-evenly">
        {SERVICES.map((service) => (
          <li key={service} className="flex items-center gap-1">
            <span className="hidden w-5 @min-[60rem]:block">
              <ServiceIcon service={service} />
            </span>
            <span className="flex-1 leading-tight font-semibold">{SERVICE_LABELS[service]}</span>
            <span className="flex gap-1">
              {COSTS.map((cost) => (
                <CostSpace key={cost} service={service} cost={cost} isSet={costs[service] === cost} />
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="min-h-4 truncate leading-4">
        {hired && buyer && (
          <>
            <strong className="font-semibold">{buyer.name}</strong> has{' '}
            {hired.services.map((s) => SERVICE_LABELS[s]).join(' and ')}
          </>
        )}
      </p>
    </BoardPart>
  );
}
function CostSpace({ service, cost, isSet }: { service: Service; cost: number; isSet: boolean }) {
  const option = useAction('price').options.find((o) => o.id === `price:${service}:${cost}`);
  const look = `grid size-5 @min-[60rem]:size-5.5 place-content-center rounded-full border text-xs leading-none font-bold tabular-nums ${
    isSet ? 'border-ink bg-ink text-panel' : 'border-[#b79256] bg-panel'
  }`;
  if (!option)
    return (
      <span className={`${look} ${isSet ? '' : 'opacity-45'}`} aria-hidden={!isSet}>
        {isSet && <span className="sr-only">Costs </span>}
        {cost}
      </span>
    );
  return (
    <button
      type="button"
      aria-label={option.label}
      className={`board-piece-can ${look}`}
      onClick={() => gesture({ type: 'pick', picks: { id: option.id } })}
    >
      {cost}
    </button>
  );
}
