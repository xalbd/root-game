import { type ClockworkDuchySummary, DUTY, MINISTERS, type Minister } from '@root/engine';
import { count, warriors } from '../../lib/names.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Facts } from '../../ui/Facts.tsx';
import { CrownIcon, SuitIcon } from '../../ui/icons.tsx';
import { OnTrack } from '../../ui/OnTrack.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import { Face } from '../duchy/Ministers.tsx';
import { Swayed } from '../duchy/Swayed.tsx';
import type { PanelProps } from '../types.ts';
import { Tally } from './Strip.tsx';

/** What is printed beside them, short enough for the board. */
const SHORT: Record<Minister, string> = {
  captain: 'Extra hit at a tunnel',
  marshal: 'A warrior at a building',
  foremole: 'Recruits 1 more',
  brigadier: 'Digs, with 3 in the Burrow',
  banker: 'Builds',
  mayor: 'A warrior for 1 point',
  earl: '+1 per citadel',
  baron: '+1 per market',
  duchess: '+2 for 3 tunnels',
};
const inParts = (seat: PanelProps['seat']) => {
  const { ministers, built, tunnels, recruit } = seat.summary as unknown as ClockworkDuchySummary;
  const pieces = [
    { kind: 'building', name: 'citadel', title: 'Citadels', count: built.citadel },
    { kind: 'building', name: 'market', title: 'Markets', count: built.market },
    { kind: 'token', name: 'tunnel', title: 'Tunnels', count: tunnels },
  ] as const;
  return { ministers, pieces, recruit };
};

export function DuchyState({ seat }: PanelProps) {
  const { ministers, pieces } = inParts(seat);
  return (
    <>
      <BoardPart aria-label="Ministers" className="board-box flex min-h-0 flex-1 flex-col px-1.5 pb-1">
        <Heading part="ministers" className="text-sm leading-5">
          Ministers
        </Heading>
        <ol className="grid min-h-0 flex-1 grid-flow-col grid-cols-2 grid-rows-5 gap-0.5">
          {ministers.map(({ id, suit, swayed }) => (
            <li
              key={id}
              title={`${MINISTERS[id].name}. ${DUTY[id]}`}
              className={`flex min-w-0 items-center gap-1 overflow-hidden rounded-sm border text-[0.6875rem] leading-3 text-[#23201a] ${swayed ? 'border-[#23201a] bg-[#fffdf8] font-semibold' : 'border-[#b79256] bg-[#fffdf8]/40'}`}
            >
              <span className="relative h-full">
                <Face id={id} className={`h-full w-4 ${swayed ? '' : 'opacity-55 grayscale'}`} />
                {swayed && (
                  <span className="absolute top-0 left-0 rounded-full bg-[#fffdf8] p-px [--color-ink:#23201a]">
                    <CrownIcon className="size-3" />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                {MINISTERS[id].name.replace(/ of .*/, '')}
                <span aria-hidden="true" className="block text-[0.625rem] leading-2.5 font-normal">
                  {SHORT[id]}
                </span>
                <span className="sr-only">
                  , {suit}, {swayed ? 'swayed' : 'not swayed'}
                </span>
              </span>
              <SuitIcon suit={suit} className="mr-0.5 size-3.5 shrink-0" />
            </li>
          ))}
        </ol>
      </BoardPart>
      <BoardPart
        aria-label="Buildings and tunnels"
        className="board-box flex items-center justify-between gap-1 px-2 py-0.5 text-xs"
      >
        {pieces.map(({ kind, name, title, count: n }) => (
          <span key={name} title={`${title} on the map`} className="flex items-center gap-1">
            <PieceIcon faction={seat.faction} kind={kind} name={name} className="size-6" />
            <span className="sr-only">{title}: </span>
            <OnTrack placed={n} total={3} />
          </span>
        ))}
      </BoardPart>
    </>
  );
}

export function DuchyStrip({ seat }: PanelProps) {
  const { ministers, pieces, recruit } = inParts(seat);
  const swayed = ministers.filter((x) => x.swayed);
  return (
    <>
      {swayed.length === 0 ? (
        <p className="text-xs text-muted">No ministers now</p>
      ) : (
        <Swayed ministers={swayed.map(({ id }) => ({ id, title: `${MINISTERS[id].name}. ${DUTY[id]}` }))} />
      )}
      <Facts>
        {pieces.map(({ kind, name, title, count: n }) => (
          <Tally
            key={name}
            label={`${title} on the map: ${count(n, name)}`}
            icon={<PieceIcon faction={seat.faction} kind={kind} name={name} className="size-5" />}
          >
            {n}
          </Tally>
        ))}
        <Tally
          label={`Recruits ${warriors(recruit)} every Birdsong`}
          icon={<WoodenIcon faction={seat.faction} className="size-4.5" />}
        >
          +{recruit}
        </Tally>
      </Facts>
    </>
  );
}
