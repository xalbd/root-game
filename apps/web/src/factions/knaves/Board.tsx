import { DEEDS, type Deed, type KnavesSummary, type SeatView } from '@root/engine';
import { count, itemName } from '../../lib/names.ts';
import { ActionsLeft } from '../../ui/board/ActionsLeft.tsx';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardItem } from '../../ui/board/BoardItem.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { Ends } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Laurel } from '../../ui/board/Laurel.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { ScrollList } from '../../ui/board/ScrollList.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { useAction } from '../../ui/board/useAsked.ts';
import { ItemIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { PlayerMark } from '../../ui/PlayerMark.tsx';
import type { PanelProps } from '../types.ts';
import { CaptainChoice, Captains } from './Captains.tsx';

const ACTIONS = 4;
const DRAWS = 1;
const ACCLAIM = 8;

/** The same parts as the printed board, side by side. */
export function KnavesBoard(props: PanelProps) {
  const { seat, onCard, others } = props;
  const { options } = useAction('chooseCaptain');
  if (options.length > 0) return <CaptainChoice {...{ seat, options }} />;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[29rem_8.75rem_minmax(0,1fr)_4.75rem] gap-1.5 @min-[66rem]:grid-cols-[37.5rem_11rem_minmax(0,1fr)_6.25rem]">
      <Turn {...props} />
      <Captains seat={seat} />
      <div className="flex min-h-0 min-w-0 flex-col gap-1.5">
        <Stash seat={seat} />
        <Mock {...{ seat, others }} />
      </div>
      <div className="flex min-h-0 flex-col gap-1.5">
        <CraftedBox seat={seat} onCard={onCard} />
        <Crew seat={seat} />
      </div>
    </div>
  );
}

function Turn({ seat, phase, willDraw }: PanelProps) {
  const { day } = seat.summary as KnavesSummary;
  // Only the Captains who can use other items than the printed ones have it.
  const trick = useAction('trick');
  const hasTrick = trick.options.length > 0 || trick.why !== undefined;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
      <Phase phase="birdsong" now={phase} isLow>
        <span className="flex-1">Ready a Captain who is face up. Place them if off the map.</span>
        <MoveOn isTurn={phase === 'birdsong'} />
      </Phase>
      <Phase
        phase="daylight"
        now={phase}
        onward={<MoveOn isTurn={phase === 'daylight'} />}
        says={
          <>
            <Step order="2nd" /> <b>Retire:</b> turn your Captain’s card face down.
          </>
        }
        aside={day ? <ActionsLeft n={day.left} /> : `Up to ${ACTIONS} actions`}
      >
        <div className="grid w-full grid-cols-[auto_auto_auto_1fr] gap-0.5">
          <BoardAction action="move">Move</BoardAction>
          <BoardAction action="battle">Battle</BoardAction>
          {hasTrick ? <BoardAction action="trick">Any item</BoardAction> : <span />}
          <BoardAction action="filch">Filch</BoardAction>
        </div>
        <div className="grid w-full grid-cols-4 gap-0.5">
          {(['dash', 'assault', 'skirmish', 'nab'] as const).map((deed) => (
            <DeedAction key={deed} deed={deed} />
          ))}
        </div>
        <div className="grid w-full grid-cols-3 gap-0.5">
          {(['revel', 'gift', 'serve'] as const).map((deed) => (
            <DeedAction key={deed} deed={deed} />
          ))}
        </div>
      </Phase>
      <Phase
        phase="evening"
        now={phase}
        isLow
        aside={<Ends step="4th" {...{ seat, draw: DRAWS, willDraw }} />}
      >
        <BoardAction action="protect" step="2nd" className="flex-1">
          Protect the Weak
        </BoardAction>
        <MoveOn idle="End turn" isTurn={phase === 'evening'} />
        <span className="board-brief w-full">
          <Step order="3rd" /> <b>Take It Easy:</b> once all Captains are face down, turn them and your items
          face up. Whoever has the most prisoners may free those around one clearing.
        </span>
      </Phase>
    </div>
  );
}

const DeedAction = ({ deed }: { deed: Deed }) => (
  <BoardAction action={deed}>
    <ItemIcon item={DEEDS[deed].item} className="size-4.5" />
    <span className="sr-only">{itemName(DEEDS[deed].item)}: </span>
    {DEEDS[deed].name}
  </BoardAction>
);

function Stash({ seat }: { seat: SeatView }) {
  const items = seat.items.toSorted(
    (a, b) => Number(a.exhausted) - Number(b.exhausted) || a.item.localeCompare(b.item),
  );
  return (
    <BoardPart aria-label="Stash" className="board-box flex min-h-0 flex-1 flex-col px-2 pb-0.5">
      {/* This low, so that two rows of items fit above the prisoners of five players. */}
      <Heading part="stash" className="text-sm leading-4.5">
        Stash
      </Heading>
      <ScrollList className="relative -mx-1 flex flex-1 flex-wrap content-start gap-x-1 gap-y-0.5 px-1.5 py-0.5">
        {items.map((held) => (
          <li key={held.id}>
            {/* So that ten fit when others read the board, where it is narrower. */}
            <BoardItem seat={seat.seat} held={held} className={items.length > 5 ? 'size-7' : 'size-8'} />
          </li>
        ))}
      </ScrollList>
    </BoardPart>
  );
}

/** What the next Evening brings as things are (Law 18.6.1). */
function Mock({ seat, others }: Pick<PanelProps, 'seat' | 'others'>) {
  const { prisoners, points } = seat.summary as KnavesSummary;
  const acclaim = ACCLAIM - (seat.supply.acclaim ?? 0);
  return (
    <BoardPart aria-label="Mock the Powerful" className="board-box px-2 pb-1 text-xs">
      <Heading part="mock" className="text-sm leading-5">
        <span className="text-[0.6875rem]">1st</span> Mock the Powerful
      </Heading>
      <PartText part="mock" />
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1">
        {/* Of up to three players on one line, of more on two. */}
        <dt className="flex min-h-6 flex-wrap items-center gap-x-1 @max-[66rem]:gap-x-0.5 @max-[66rem]:tracking-tight">
          Prisoners
          {prisoners.length === 0 && <span className="text-muted">none</span>}
          {prisoners.map(({ seat: who, count: n }) => {
            const other = others.find((x) => x.seat === who);
            return (
              <span
                key={who}
                title={`${n} of ${other?.name}`}
                className="flex items-center text-sm font-bold tabular-nums"
              >
                <PlayerMark faction={other?.faction ?? ''} className="size-4.5 @max-[66rem]:size-3.5" />
                <span className="sr-only">{other?.name}: </span>
                {n}
              </span>
            );
          })}
        </dt>
        <dd>
          <Laurel>+{points.prisoners}</Laurel>
        </dd>
        <dt className="flex h-6 items-center gap-1">
          Acclaim
          <PieceIcon faction={seat.faction} kind="token" name="acclaim" className="size-4.5" />
          <span className="text-sm font-bold tabular-nums">{acclaim}</span>
        </dt>
        <dd>
          <Laurel>+{points.acclaim}</Laurel>
        </dd>
      </dl>
    </BoardPart>
  );
}

function Crew({ seat }: { seat: SeatView }) {
  const { warrior: skunks = 0, acclaim = 0 } = seat.supply;
  const own = { seat: seat.seat, faction: seat.faction, className: 'size-8' };
  return (
    <BoardPart aria-label="Supply" className="board-box px-1.5 pb-1.5">
      <Heading part="crew" className="text-sm leading-5">
        Supply
      </Heading>
      <div className="flex items-end justify-around pr-1">
        <BoardPiece
          {...own}
          piece="warrior"
          count={skunks}
          label={`${count(skunks, 'Skunk')} not on the map`}
        />
        <BoardPiece
          {...own}
          piece={{ kind: 'token', name: 'acclaim' }}
          count={acclaim}
          label={`${acclaim} acclaim left to place`}
        />
      </div>
    </BoardPart>
  );
}
