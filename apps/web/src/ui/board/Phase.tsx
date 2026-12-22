import type { PlayerView } from '@root/engine';
import type { ReactNode } from 'react';
import { PHASES } from '../Banner.tsx';
import { BoardPart } from './BoardPart.tsx';

type PhaseId = PlayerView['turn']['phase'];
const ORDER = Object.keys(PHASES);

/** One part of the turn, as printed on a faction board. A white frame is around the current one. */
export function Phase({
  phase,
  now,
  aside,
  children,
}: {
  phase: PhaseId;
  /** Where this player's turn is, or null outside of it. */
  now: PhaseId | null;
  /** At the right of the title. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const isNow = phase === now;
  const isDone = now !== null && ORDER.indexOf(phase) < ORDER.indexOf(now);
  return (
    <BoardPart
      aria-label={PHASES[phase]}
      aria-current={isNow ? 'step' : undefined}
      className={`board-box ${isNow ? 'board-now' : ''}`}
    >
      <div
        className={`board-phase-${phase} flex items-center justify-between px-2 text-[#23201a] ${isNow ? '' : 'opacity-85'}`}
      >
        <h3 className="font-heading text-sm leading-4.5">{PHASES[phase]}</h3>
        <span className="flex items-center gap-1 text-[0.6875rem] font-semibold">
          {isDone ? 'Done' : aside}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1 px-1.5 py-0.5 text-xs">{children}</div>
    </BoardPart>
  );
}
