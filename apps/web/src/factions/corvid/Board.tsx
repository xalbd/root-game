import { type CorvidSecrets, type CorvidSummary, PLOTS, type Plot } from '@root/engine';
import { count, warriors } from '../../lib/names.ts';
import { ActionsLeft } from '../../ui/board/ActionsLeft.tsx';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { DrawAndKeep } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Laurel } from '../../ui/board/Laurel.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';
import { PLOT_WORDS } from './words.ts';

const ACTIONS = 3;

/** The same parts as the printed board, side by side. */
export function CorvidBoard({ seat, own, phase, willDraw, onCard }: PanelProps) {
  const { up, down, points, cost, draw, actionsLeft } = seat.summary as CorvidSummary;
  const secrets = own as CorvidSecrets | null;
  const left = seat.supply.warrior ?? 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[24rem_minmax(0,1fr)_5.75rem] gap-1.5 @min-[66rem]:grid-cols-[30rem_minmax(0,1fr)_6.5rem]">
      <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
        <Phase phase="birdsong" now={phase}>
          <span className="grid w-full grid-cols-[1fr_1.35fr_1.25fr] gap-1">
            <BoardAction action="craft" step="1st">
              Craft
            </BoardAction>
            <BoardAction action="flip" step="2nd">
              Flip
            </BoardAction>
            <BoardAction action="recruit" step="3rd">
              Recruit
            </BoardAction>
          </span>
        </Phase>
        <Phase
          phase="daylight"
          now={phase}
          aside={actionsLeft === null ? `Up to ${ACTIONS} actions` : <ActionsLeft n={actionsLeft} />}
        >
          <span className="grid w-full grid-cols-[auto_1.5fr_1fr] gap-x-1 gap-y-0.5">
            <BoardAction action="move">Move</BoardAction>
            <BoardAction action="plot" className="row-span-2">
              Plot
            </BoardAction>
            <BoardAction action="trick" className="row-span-2">
              Trick
            </BoardAction>
            <BoardAction action="battle">Battle</BoardAction>
          </span>
        </Phase>
        <Phase phase="evening" now={phase} isLow>
          <span className="flex w-full items-center gap-1">
            <Step order="1st" />
            <Heading part="exert" as="span" className="text-xs">
              Exert
            </Heading>
            <PartText part="exert" className="flex-1" />
            <Step order="2nd" />
            <span className="first-letter:uppercase">
              <DrawAndKeep {...{ seat, draw, willDraw }} />
            </span>
            <MoveOn idle="End turn" isTurn={phase !== null} />
          </span>
        </Phase>
      </div>
      <BoardPart aria-label="Plots" className="board-box flex min-h-0 flex-col px-1.5 pb-1">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <Heading part="plots" className="text-sm leading-5">
            Plots
          </Heading>
          <span title={`The next plot placed this turn takes ${warriors(cost)} from its clearing`}>
            Next costs <strong>{warriors(cost)}</strong>
          </span>
          <span className="flex items-center gap-1" title={`The next flip scores ${count(points, 'point')}`}>
            Next flip <Laurel>+{points}</Laurel>
          </span>
          <span
            className="flex items-center gap-1"
            title={`${count(down.length, 'plot')} face down on the map`}
          >
            <PieceIcon faction={seat.faction} kind="token" name="plot" className="size-4.5" />
            <strong>{down.length}</strong> hidden
          </span>
        </div>
        <ul className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-1">
          {PLOTS.map((plot) => (
            <PlotSpace
              key={plot}
              plot={plot}
              seat={seat}
              left={secrets?.left[plot] ?? null}
              open={Object.values(up).filter((x) => x === plot).length}
              hidden={secrets ? Object.values(secrets.down).filter((x) => x === plot).length : null}
            />
          ))}
        </ul>
      </BoardPart>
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
            label={`${count(left, 'warrior')} not on the map`}
          />
        </BoardPart>
      </div>
    </div>
  );
}

interface SpaceProps extends Pick<PanelProps, 'seat'> {
  plot: Plot;
  /** Only their player knows how many are left, and how many of those on the map are face down. */
  left: number | null;
  hidden: number | null;
  open: number;
}
function PlotSpace({ plot, seat, left, hidden, open }: SpaceProps) {
  const { name, short, text } = PLOT_WORDS[plot];
  const piece = { kind: 'token', name: plot } as const;
  const onMap = [...(open > 0 ? [`${open} face up`] : []), ...(hidden ? [`${hidden} hidden`] : [])].join(
    ', ',
  );
  return (
    <li className="flex min-w-0 items-center gap-2 rounded border border-line bg-panel px-1.5" title={text}>
      {left === null ? (
        <PieceIcon faction={seat.faction} {...piece} className="size-9" />
      ) : (
        <BoardPiece
          seat={seat.seat}
          faction={seat.faction}
          piece={piece}
          count={left}
          label={`${name}: ${left} left to place`}
        />
      )}
      <span className="grid min-w-0 text-xs leading-4">
        <span>
          <strong className="font-heading text-sm font-normal">{name}</strong>
          {onMap && <span className="ml-1.5 font-semibold whitespace-nowrap">{onMap}</span>}
        </span>
        <span className="leading-3.5">{short}</span>
      </span>
    </li>
  );
}
