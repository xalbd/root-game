import type { DiasporaSummary, SeatView } from '@root/engine';
import { count } from '../../lib/names.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { Ends } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { CardIcon } from '../../ui/icons.tsx';
import type { PanelProps } from '../types.ts';
import { SuitPoints } from './SuitPoints.tsx';

/** Law 16.6.3. */
const DRAWS = [
  { from: '0–1', cards: 1 },
  { from: '2–3', cards: 2 },
  { from: '4–7', cards: 3 },
  { from: '8+', cards: 4 },
];

/** The same parts as the printed board, side by side. */
export function DiasporaBoard(props: PanelProps) {
  const { seat, onCard } = props;
  const warriors = seat.supply.warrior ?? 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[29.5rem_minmax(0,1fr)_5.5rem] gap-1.5 @min-[66rem]:grid-cols-[33rem_minmax(0,1fr)_7rem]">
      <Turn {...props} />
      <div className="flex min-h-0 min-w-0 flex-col gap-1.5">
        <Enclaves seat={seat} />
        <Evenings seat={seat} />
      </div>
      <div className="flex min-h-0 flex-col gap-1.5">
        <CraftedBox seat={seat} onCard={onCard} />
        <div className="grid place-items-center pb-1">
          <BoardPiece
            seat={seat.seat}
            faction={seat.faction}
            piece="warrior"
            count={warriors}
            label={`${count(warriors, 'warrior')} not on the map`}
          />
        </div>
      </div>
    </div>
  );
}

function Turn({ seat, phase, willDraw }: PanelProps) {
  const { draw } = seat.summary as DiasporaSummary;
  // Both are battles, so only the one of this part of the turn can be lit.
  const isEvening = phase === 'evening';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
      <Phase phase="birdsong" now={phase} onward={<MoveOn isTurn={phase === 'birdsong'} />}>
        <span className="grid w-full grid-cols-[6.75rem_1fr_auto_1.75fr] items-center gap-1">
          <BoardAction action="craft" step="1st">
            Craft
          </BoardAction>
          <BoardAction action="rally" step="2nd">
            Rally
          </BoardAction>
          or
          <BoardAction action="reconcile">Reconcile</BoardAction>
        </span>
      </Phase>
      <Phase
        phase="daylight"
        now={phase}
        onward={<MoveOn isTurn={phase === 'daylight'} />}
        aside="Up to 3 times, in any order"
      >
        <span className="flex w-full items-center gap-1">
          <span className="board-brief w-19">
            <b className="text-xs">Settle</b> in one clearing:
          </span>
          <BoardAction action="move" className="flex-1">
            Move in
          </BoardAction>
          then
          {isEvening ? <Faded>Battle</Faded> : <Battle>Battle</Battle>}
          or
          <BoardAction action="settle" className="flex-1">
            Enclave
          </BoardAction>
        </span>
        <BoardAction action="provoke" className="w-full">
          Provoke
        </BoardAction>
      </Phase>
      <Phase
        phase="evening"
        now={phase}
        onward={<MoveOn isTurn={isEvening} />}
        aside={<Ends step="3rd" {...{ seat, draw, willDraw }} />}
      >
        <span className="flex w-full items-center gap-1">
          {isEvening ? <Battle step>Retaliate</Battle> : <Faded step>Retaliate</Faded>}
          <span className="board-brief w-24">At each Militant enclave.</span>
          <BoardAction action="integrate" step="2nd" className="flex-1">
            Integrate
          </BoardAction>
        </span>
      </Phase>
    </div>
  );
}
const Battle = ({ children, step = false }: { children: string; step?: boolean }) => (
  <BoardAction action="battle" {...(step && { step: '1st' })}>
    {children}
  </BoardAction>
);
const Faded = ({ children, step = false }: { children: string; step?: boolean }) => (
  <span className="flex">
    {step && <Step order="1st" />}
    <span aria-disabled="true" className="board-action">
      {children}
    </span>
  </span>
);

/** Both sides of the same tokens, and what each does to its clearing. */
function Enclaves({ seat }: { seat: SeatView }) {
  const { left, peaceful, militant } = seat.summary as DiasporaSummary;
  return (
    <BoardPart aria-label="Enclaves" className="board-box min-h-0 flex-1 px-2 pb-1">
      <div className="flex items-baseline justify-between">
        <Heading part="enclaves" className="text-sm leading-5">
          Enclaves
        </Heading>
        <PartText part="enclaves" />
        <span className="text-xs">{left} left to place</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Side seat={seat} name="peaceful" n={peaceful} title="Peaceful" law="fears">
          Adds the frog suit to its clearing.
        </Side>
        <Side seat={seat} name="militant" n={militant} title="Militant" law="negotiations">
          Covers the suit of its clearing, which then is only a frog clearing.
        </Side>
      </div>
      <div className="mt-1 flex items-start gap-2">
        <Heading part="pond" as="span" className="text-sm leading-4 whitespace-nowrap">
          The Pond
        </Heading>
        <PartText part="pond" />
      </div>
    </BoardPart>
  );
}
function Side({
  seat,
  name,
  n,
  title,
  law,
  children,
}: {
  seat: SeatView;
  name: string;
  n: number;
  title: string;
  /** The part that says when it turns over. */
  law: string;
  children: string;
}) {
  return (
    <div className="min-w-0 pt-0.5">
      <div className="flex items-center gap-1.5">
        <BoardPiece
          seat={seat.seat}
          faction={seat.faction}
          piece={{ kind: 'token', name }}
          label={`${title} enclave, ${n} on the map`}
          className="size-9"
        />
        <span className="text-xs leading-tight">
          <Heading part={law} as="span" className="block text-sm leading-4">
            {title}
          </Heading>
          <strong className="text-sm font-bold tabular-nums">{n}</strong> on the map
        </span>
      </div>
      <p className="mt-0.5 text-[0.6875rem] leading-tight @min-[66rem]:text-xs">{children}</p>
    </div>
  );
}

/** What the Evening brings as things stand. */
function Evenings({ seat }: { seat: SeatView }) {
  const { draw, points } = seat.summary as DiasporaSummary;
  return (
    <BoardPart aria-label="Evening as things stand" className="board-box grid gap-0.5 px-2 pb-1">
      <div className="flex items-center justify-between">
        <Heading part="integrates" as="span" className="text-sm leading-5">
          A card scores
        </Heading>
        <SuitPoints points={points} />
      </div>
      <div className="flex items-center justify-between text-xs">
        <Heading part="draws" as="span" className="text-sm leading-5">
          Draw
        </Heading>
        {DRAWS.map((row) => (
          <span
            key={row.from}
            aria-current={row.cards === draw ? 'true' : undefined}
            className={`flex items-center gap-0.5 rounded px-1 whitespace-nowrap ${row.cards === draw ? 'bg-ink font-bold text-panel' : ''}`}
          >
            {row.from}: <CardIcon className="h-4" />
            {row.cards}
          </span>
        ))}
      </div>
    </BoardPart>
  );
}
