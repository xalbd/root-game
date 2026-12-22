import { MARQUISE_TRACKS, type MarquiseSummary } from '@root/engine';
import { count } from '../../lib/names.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { SuitIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';

const TRACKS = [
  ['sawmill', 'Sawmill'],
  ['workshop', 'Workshop'],
  ['recruiter', 'Recruiter'],
] as const;

/** The same parts as the printed board, side by side. */
export function MarquiseBoard({ seat, phase, onCard }: PanelProps) {
  const { draw, turn } = seat.summary as MarquiseSummary;
  const { supply } = seat;
  const own = { seat: seat.seat, faction: seat.faction };
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[18rem_minmax(0,1fr)_7.75rem] gap-1.5">
      <div className="grid content-between gap-1">
        <Phase phase="birdsong" now={phase}>
          Place 1 wood at each sawmill
        </Phase>
        <Phase phase="daylight" now={phase} aside={turn && <ActionsLeft n={turn.actionsLeft} />}>
          <div className="grid w-full grid-cols-3 gap-1">
            <BoardAction action="craft">Craft</BoardAction>
            <BoardAction action="battle">Battle</BoardAction>
            <BoardAction action="move">March</BoardAction>
            <BoardAction action="recruit">Recruit</BoardAction>
            <BoardAction action="build">Build</BoardAction>
            <BoardAction action="overwork">Overwork</BoardAction>
            <BoardAction action="extraAction" className="board-space col-span-3">
              <SuitIcon suit="bird" className="size-4" /> Bird card here: 1 more action
            </BoardAction>
          </div>
        </Phase>
        <Phase phase="evening" now={phase}>
          <span className="flex-1">Draw {count(draw, 'card')}, keep 5</span>
          <MoveOn idle="End turn" isTurn={phase !== null} />
        </Phase>
      </div>
      <BuildingTracks seat={seat} />
      <div className="flex min-h-0 flex-col gap-1.5">
        <CraftedBox seat={seat} onCard={onCard} />
        <section aria-label="Supply" className="board-box flex flex-col items-center gap-1 px-1.5 pb-2">
          <h3 className="font-heading text-sm leading-5">Supply</h3>
          <div className="flex items-center gap-3">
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
        </section>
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

function BuildingTracks({ seat }: Pick<PanelProps, 'seat'>) {
  const { tracks } = seat.summary as MarquiseSummary;
  return (
    <table className="board-box h-full w-full table-fixed text-center">
      <caption className="sr-only">Buildings. Building one uncovers its points.</caption>
      <thead>
        <tr>
          <th scope="col" className="w-22 pl-2.5 text-left text-[0.6875rem] font-medium">
            Wood to build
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
            <th scope="row" className="pl-2.5 text-left font-heading text-sm">
              {title}
            </th>
            {MARQUISE_TRACKS.points[name].map((points, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the columns of the board
              <td key={i}>
                <Space
                  {...{ seat, name, title, points }}
                  cost={MARQUISE_TRACKS.cost[i] ?? 0}
                  state={i < tracks[name].built ? 'built' : i === tracks[name].built ? 'next' : 'later'}
                  extraCard={name === 'recruiter' && MARQUISE_TRACKS.extraDraws.includes(i + 1)}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface SpaceProps extends Pick<PanelProps, 'seat'> {
  name: string;
  title: string;
  cost: number;
  points: number;
  state: 'built' | 'next' | 'later';
  /** Once it is uncovered, the Marquise draws one card more. */
  extraCard: boolean;
}
function Space({ seat, name, title, cost, points, state, extraCard }: SpaceProps) {
  const piece = { kind: 'building', name } as const;
  const scores = `scores ${count(points, 'point')}${extraCard ? ' and draws 1 more card every Evening' : ''}`;
  return (
    <span
      className="board-slot relative mx-auto grid size-10.5 place-content-center"
      title={state === 'built' ? `Built: ${scores}` : undefined}
    >
      {state === 'built' && (
        <span className="grid size-7 place-content-center rounded-full border-2 border-[#8c6a2e] text-xs font-bold">
          <span className="sr-only">Built, </span>+{points}
        </span>
      )}
      {state === 'next' && (
        <BoardPiece
          seat={seat.seat}
          faction={seat.faction}
          piece={piece}
          label={`${title}: costs ${cost} wood, ${scores}`}
        />
      )}
      {state === 'later' && <PieceIcon faction={seat.faction} {...piece} className="size-9" />}
      {state !== 'built' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-1.5 -bottom-1 rounded-full border border-[#8c6a2e] bg-[#fffdf8] px-1 text-[0.625rem] leading-3.5 font-bold text-[#23201a]"
        >
          +{points}
        </span>
      )}
      {extraCard && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1 -right-1 h-3.5 w-2.5 rounded-xs border-2 border-[#7a2f1d] bg-[#f3c27a]"
        />
      )}
    </span>
  );
}
