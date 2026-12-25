import { MARQUISE_TRACKS, type MarquiseSummary } from '@root/engine';
import { count } from '../../lib/names.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { DrawAndKeep } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { spaceState, TrackSpace } from '../../ui/board/TrackSpace.tsx';
import { useAsked } from '../../ui/board/useAsked.ts';
import { SuitIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';

const TRACKS = [
  ['sawmill', 'Sawmill'],
  ['workshop', 'Workshop'],
  ['recruiter', 'Recruiter'],
] as const;

/** The same parts as the printed board, side by side. */
export function MarquiseBoard({ seat, phase, willDraw, onCard }: PanelProps) {
  const { draw, turn } = seat.summary as MarquiseSummary;
  const { supply } = seat;
  const own = { seat: seat.seat, faction: seat.faction };
  const isMarching = useAsked().decision?.kind === 'marquise.march';
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[18rem_minmax(0,1fr)_7.75rem] gap-1.5">
      <div className="grid content-between gap-1">
        <Phase phase="birdsong" now={phase}>
          <span className="flex-1">Place 1 wood at each sawmill</span>
          <MoveOn isTurn={phase === 'birdsong'} />
        </Phase>
        <Phase phase="daylight" now={phase} aside={turn && <ActionsLeft n={turn.actionsLeft} />}>
          <div className="grid w-full grid-cols-[auto_auto_auto] gap-1">
            <BoardAction action="craft" step="1st">
              Craft
            </BoardAction>
            <span className="col-span-2 flex items-center gap-0.5">
              <Step order="2nd" /> Up to 3 actions, in any order:
            </span>
            <BoardAction action="battle">Battle</BoardAction>
            <BoardAction action="move">March</BoardAction>
            <BoardAction action="recruit">Recruit</BoardAction>
            <BoardAction action="build">Build</BoardAction>
            <BoardAction action="overwork">Overwork</BoardAction>
            {isMarching ? (
              // In the place of the space for a card, which can't be used during a March.
              <span className="grid *:justify-center">
                <MoveOn isTurn />
              </span>
            ) : (
              <BoardAction action="extraAction" className="board-space">
                <SuitIcon suit="bird" className="size-4" /> <span className="sr-only">Bird card: </span>+1
                action
              </BoardAction>
            )}
          </div>
        </Phase>
        <Phase phase="evening" now={phase}>
          <span className="flex-1">
            <span className="inline-block first-letter:uppercase">
              <DrawAndKeep {...{ seat, draw, willDraw }} />
            </span>
          </span>
          <MoveOn idle="End turn" isTurn={phase !== null && phase !== 'birdsong' && !isMarching} />
        </Phase>
      </div>
      <BuildingTracks seat={seat} />
      <div className="flex min-h-0 flex-col gap-1.5">
        <CraftedBox seat={seat} onCard={onCard} />
        <BoardPart aria-label="Supply" className="board-box flex flex-col items-center gap-1 px-1.5 pb-2">
          <Heading part="supply" className="text-sm leading-5">
            Supply
          </Heading>
          <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-3 *:shrink-0">
            <BoardPiece
              {...own}
              piece="warrior"
              count={supply.warrior ?? 0}
              label={`${count(supply.warrior ?? 0, 'warrior')} not on the map`}
            />
            <BoardPiece
              {...own}
              piece={{ kind: 'token', name: 'wood' }}
              count={supply.wood ?? 0}
              label={`${supply.wood ?? 0} wood not on the map`}
              className="size-8"
            />
            {(supply.keep ?? 0) > 0 && phase === null && (
              <BoardPiece
                {...own}
                piece={{ kind: 'token', name: 'keep' }}
                label="The keep"
                className="size-8"
              />
            )}
          </div>
        </BoardPart>
      </div>
    </div>
  );
}

/** A dot for each. */
function ActionsLeft({ n }: { n: number }) {
  return (
    <>
      <span>
        Actions<span className="sr-only"> left: {n}</span>
      </span>
      {Array.from({ length: Math.max(3, n) }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: dots
          key={i}
          className={`size-3 rounded-full border-2 border-[#23201a] ${i < n ? 'bg-[#23201a]' : ''}`}
        />
      ))}
    </>
  );
}

const drawsMore = (name: string, i: number) =>
  name === 'recruiter' && MARQUISE_TRACKS.extraDraws.includes(i + 1);

function BuildingTracks({ seat }: Pick<PanelProps, 'seat'>) {
  const { tracks } = seat.summary as MarquiseSummary;
  return (
    // WebKit doesn't give a table the height of a stretched grid cell, but it does here.
    <div className="board-box relative isolate">
      <table
        // A caption, even a hidden one, takes its height from the table in WebKit.
        aria-label="Buildings. Building one uncovers its points."
        className="absolute inset-0 h-full w-full table-fixed text-center"
      >
        <thead>
          <tr>
            <th scope="col" className="w-20 pl-2 text-left text-[0.6875rem] font-medium">
              <Heading part="cost" as="span">
                Cost
              </Heading>
            </th>
            {MARQUISE_TRACKS.cost.map((cost, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the columns of the board
              <th scope="col" key={i} className="pt-1 text-sm font-semibold">
                <span className="inline-flex items-center gap-1">
                  <PieceIcon faction={seat.faction} kind="token" name="wood" className="size-4.5" />
                  {cost}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TRACKS.map(([name, title]) => (
            <tr key={name}>
              <th scope="row" className="pl-2 text-left font-heading text-sm">
                <Heading part={name} as="span">
                  {title}
                </Heading>
              </th>
              {MARQUISE_TRACKS.points[name].map((points, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the columns of the board
                <td key={i} className="@min-[60rem]:[--grow:1.16]">
                  <TrackSpace
                    {...{ seat, points }}
                    piece={{ kind: 'building', name }}
                    label={`${title}: costs ${MARQUISE_TRACKS.cost[i]} wood, scores ${count(points, 'point')}${drawsMore(name, i) ? ' and draws 1 more card every Evening' : ''}`}
                    state={spaceState(i, tracks[name].built)}
                    extraCard={drawsMore(name, i)}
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
