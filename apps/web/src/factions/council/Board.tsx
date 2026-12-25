import {
  ASSEMBLY_CARDS,
  ASSEMBLY_COUNT,
  type CardId,
  type CouncilSummary,
  getCard,
  type SeatView,
} from '@root/engine';
import { cardThing, thingOf } from '../../lib/choose.ts';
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
import { revealedBy } from '../../ui/board/Revealed.tsx';
import { ScrollList } from '../../ui/board/ScrollList.tsx';
import { spaceState, TrackSpace } from '../../ui/board/TrackSpace.tsx';
import { TuckedCard, TuckedSuit } from '../../ui/board/TuckedCard.tsx';
import { useAction, useAsked } from '../../ui/board/useAsked.ts';
import type { PanelProps } from '../types.ts';
import { Loyalists } from './Loyalists.tsx';

/** Law 17.6.4: how many assemblies, and what they score. */
const OVERSEE = [
  { from: '1', points: 1 },
  { from: '2–3', points: 2 },
  { from: '4', points: 3 },
  { from: '5–6', points: 4 },
];

/** The same parts as the printed board, side by side. */
export function CouncilBoard(props: PanelProps) {
  const { seat, onCard } = props;
  const warriors = seat.supply.warrior ?? 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[20rem_minmax(0,1fr)_6rem] gap-1.5 @min-[60rem]:grid-cols-[22rem_minmax(0,1fr)_7rem]">
      <Turn {...props} />
      <div className="flex min-h-0 min-w-0 flex-col gap-1.5">
        <Assemblies seat={seat} />
        <div className="flex min-h-0 flex-1 gap-1.5">
          <Waiting seat={seat} />
          <RevealedCards seat={seat} onCard={onCard} />
        </div>
      </div>
      <div className="flex min-h-0 flex-col gap-1.5">
        <CraftedBox seat={seat} onCard={onCard} />
        <div className="grid place-items-center">
          <BoardPiece
            seat={seat.seat}
            faction={seat.faction}
            piece="warrior"
            count={warriors}
            label={`${count(warriors, 'warrior')} neither on the map nor Loyalists`}
          />
        </div>
      </div>
    </div>
  );
}

function Turn({ seat, phase, willDraw }: PanelProps) {
  const { draw } = seat.summary as CouncilSummary;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
      <Phase phase="birdsong" now={phase} aside="a card for each">
        <span className="tight-actions flex w-full gap-0.5 *:flex-auto">
          <BoardAction action="reveal">Reveal</BoardAction>
          <BoardAction action="move">Move</BoardAction>
          <BoardAction action="recruit">Recruit</BoardAction>
          <BoardAction action="battle">Battle</BoardAction>
          <BoardAction action="assemble">Assemble</BoardAction>
        </span>
        <MoveOn isTurn={phase === 'birdsong'} />
      </Phase>
      <Phase phase="daylight" now={phase}>
        <span title="Law 17.5.1">Sleep: assemblies that others rule close</span>
        <MoveOn isTurn={phase === 'daylight'} />
      </Phase>
      <Phase
        phase="evening"
        now={phase}
        aside={
          <>
            Score, then <DrawAndKeep {...{ seat, draw: 1, willDraw }} />
          </>
        }
      >
        <span className="tight-actions flex w-full gap-0.5 *:flex-auto">
          <BoardAction action="banish" step="1st">
            Banish
          </BoardAction>
          <BoardAction action="agitate">Agitate</BoardAction>
          <BoardAction action="empower">Empower</BoardAction>
        </span>
        <span className="tight-actions flex w-full gap-0.5 *:flex-auto">
          <BoardAction action="craft" step="2nd">
            Craft
          </BoardAction>
          <BoardAction action="draw">or draw {draw}</BoardAction>
          <BoardAction action="remove" step="3rd">
            Remove
          </BoardAction>
        </span>
        <MoveOn isTurn={phase === 'evening'} />
      </Phase>
    </div>
  );
}

function Assemblies({ seat }: { seat: SeatView }) {
  const { left, points } = seat.summary as CouncilSummary;
  return (
    <BoardPart aria-label="Assemblies" className="board-box px-2 pb-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Heading part="assemblies" className="text-sm leading-5">
          Assemblies
        </Heading>
        <Oversee points={points} />
      </div>
      <div className="mt-1 -mb-1 flex justify-between @min-[60rem]:[--grow:1.16]">
        {ASSEMBLY_CARDS.map((hasCard, i) => (
          <TrackSpace
            // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the board
            key={i}
            seat={seat}
            points={0}
            gives={null}
            piece={{ kind: 'token', name: 'assembly' }}
            label={`Assembly ${i + 1}${hasCard ? ': on the map, you draw 1 more card in an Evening without crafting' : ''}`}
            state={spaceState(i, ASSEMBLY_COUNT - left)}
            extraCard={hasCard}
          />
        ))}
      </div>
    </BoardPart>
  );
}

/** What the next Evening scores as things stand is marked. */
const Oversee = ({ points }: { points: number }) => (
  <span className="flex items-center gap-0.5 text-xs @min-[60rem]:gap-1.5">
    <Heading part="oversee" as="span" className="text-sm leading-5">
      Oversee
    </Heading>
    {OVERSEE.map((row) => (
      <span
        key={row.points}
        aria-current={row.points === points ? 'true' : undefined}
        className={`flex items-center rounded px-1 whitespace-nowrap ${row.points === points ? 'bg-[#ffe08a] font-bold text-[#23201a]' : ''}`}
      >
        {row.from}: <LaurelIcon />+{row.points}
      </span>
    ))}
  </span>
);

function Waiting({ seat }: { seat: SeatView }) {
  const { loyalists } = seat.summary as CouncilSummary;
  // Only there while they are asked, for an assembly that closed or was empowered (Law 17.2.4, 17.6.1.3).
  const gain = useAction('gainLoyalist');
  const points = useAction('score');
  return (
    <BoardPart aria-label="Loyalists" className="board-box flex flex-col items-center px-2">
      <Heading part="loyalists" className="text-sm leading-5">
        Loyalists
      </Heading>
      <span className="my-auto">
        <Loyalists n={loyalists} className="size-9" />
      </span>
      <span className="tight-actions flex gap-0.5 pb-1 empty:hidden">
        {gain.options.length > 0 && <BoardAction action="gainLoyalist">Gain</BoardAction>}
        {points.options.length > 0 && <BoardAction action="score">Or score 1</BoardAction>}
      </span>
    </BoardPart>
  );
}

/** They lie here until the Evening, when they are clicked one by one (Law 17.6.1). */
function RevealedCards({ seat, onCard }: { seat: SeatView; onCard: (card: CardId) => void }) {
  const cards = revealedBy(seat);
  const { decision } = useAsked();
  const isBack = (card: CardId) =>
    decision?.options.find(
      (o) => o.action === 'return' && o.subject && thingOf(o.subject) === cardThing(card),
    );
  // The one that is coming back.
  const current = decision?.kind === 'council.returned' ? decision.options[0]?.card : undefined;
  return (
    <BoardPart aria-label="Revealed cards" className="board-box flex min-w-0 flex-1 flex-col px-1.5 pb-1">
      <Heading part="revealed" className="text-sm leading-5">
        Revealed
      </Heading>
      <ScrollList className="grid min-h-0 flex-1 grid-cols-2 content-start gap-x-1 gap-y-0.5">
        {cards.length === 0 && <li className="text-xs text-muted">No cards</li>}
        {cards.map((card) => {
          const { name, suit } = getCard(card);
          const option = isBack(card);
          return (
            <li key={card} className="h-6.5 min-w-0">
              <TuckedCard
                {...{ card, name, hasNames: true, isTight: false, can: option !== undefined }}
                isOn={card === current}
                words={`${name}, ${suitName(suit)}`}
                suit={{ node: <TuckedSuit suit={suit} done={false} className="size-4.5" />, done: false }}
                onClick={() => (option ? gesture({ type: 'pick', picks: { id: option.id } }) : onCard(card))}
              />
            </li>
          );
        })}
      </ScrollList>
    </BoardPart>
  );
}
