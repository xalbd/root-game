import { type ClockworkCorvidSummary, PLOTS } from '@root/engine';
import { count, upper } from '../../lib/names.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { Facts } from '../../ui/Facts.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { Points } from './marks.tsx';
import { Tally } from './Strip.tsx';
import { PLOT_DOES } from './words.ts';

const summaryIn = (seat: PanelProps['seat']) => {
  const summary = seat.summary as unknown as ClockworkCorvidSummary;
  const open = Object.entries(summary.up);
  return { ...summary, open: PLOTS.map((plot) => ({ plot, at: open.filter(([, x]) => x === plot) })) };
};

export function CorvidState({ seat, clearing }: PanelProps) {
  const { open, down, left, points } = summaryIn(seat);
  return (
    <>
      <BoardPart aria-label="Plots" className="board-box flex min-h-0 flex-1 flex-col px-2 pb-1 text-xs">
        <Heading part="plots" className="text-sm leading-5">
          Plots
        </Heading>
        <ul className="grid flex-1 content-evenly gap-x-2 gap-y-0.5">
          {open.map(({ plot, at }) => (
            <li
              key={plot}
              className={`flex items-center gap-1.5 leading-3.25 ${at.length > 0 ? '' : 'opacity-60'}`}
            >
              <PieceIcon faction={seat.faction} kind="token" name={plot} className="size-5.5 shrink-0" />
              <span className="flex-1 text-[0.6875rem]">
                <strong className="block font-semibold">{upper(plot)}</strong>
                {PLOT_DOES[plot]}
              </span>
              <span className="flex shrink-0 gap-1 font-semibold">
                {at.length === 0 ? (
                  <span className="sr-only">None face up</span>
                ) : (
                  at.map(([where]) => <WithPlaces key={where} text={clearing(where)} />)
                )}
              </span>
            </li>
          ))}
        </ul>
      </BoardPart>
      <BoardPart aria-label="Points for plots" className="board-box flex items-center gap-1.5 px-2 text-xs">
        <PieceIcon faction={seat.faction} kind="token" name="plot" className="size-6" />
        <span className="leading-3.5 whitespace-nowrap">
          <strong className="text-sm">{down.length}</strong> hidden
          <br />
          {left} left
        </span>
        <Points title={`The next plot that it flips scores ${count(points, 'point')}`}>{points}</Points>
        <span className="leading-3.5">
          next
          <br />
          flip
        </span>
      </BoardPart>
    </>
  );
}

export function CorvidStrip({ seat }: PanelProps) {
  const { open, down, points, extortion, level } = summaryIn(seat);
  const evening = extortion + (level === 'nightmare' ? 1 : 0);
  return (
    <Facts>
      <Tally
        label={`${count(down.length, 'plot')} face down`}
        icon={<PieceIcon faction={seat.faction} kind="token" name="plot" className="size-5" />}
      >
        {down.length}
      </Tally>
      {open
        .filter(({ at }) => at.length > 0)
        .map(({ plot, at }) => (
          <Tally
            key={plot}
            label={`${count(at.length, plot)} face up. ${PLOT_DOES[plot]}`}
            icon={<PieceIcon faction={seat.faction} kind="token" name={plot} className="size-5" />}
          >
            {at.length}
          </Tally>
        ))}
      <Tally label={`The next plot that it flips scores ${count(points, 'point')}`} icon={<LaurelIcon />}>
        +{points}
        <span className="text-xs font-normal"> next flip</span>
      </Tally>
      {evening > 0 && (
        <Tally label="Points every Evening" icon={<LaurelIcon />}>
          +{evening}
          <span className="text-xs font-normal"> per turn</span>
        </Tally>
      )}
    </Facts>
  );
}
