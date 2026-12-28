import type { PlayerView } from '@root/engine';
import { createContext, type ReactNode } from 'react';
import { PHASES } from '../Banner.tsx';
import { BoardPart } from './BoardPart.tsx';

type PhaseId = PlayerView['turn']['phase'];
const ORDER = Object.keys(PHASES);

/** Whether what is printed here belongs to another part of the turn than the current one. */
export const NotNow = createContext(false);

/** One part of the turn, as printed on a faction board. A white frame is around the current one. */
export function Phase({
  phase,
  now,
  aside,
  says,
  onward,
  isLow = false,
  children,
}: {
  phase: PhaseId;
  /** Where this player's turn is, or null outside of it. */
  now: PhaseId | null;
  /** At the right of the title, or under it if `isLow`. */
  aside?: ReactNode;
  /** Printed after the title, for all that is below it. */
  says?: ReactNode;
  /** The button that ends this part, at the far right of its title, where it takes no room from the rest. */
  onward?: ReactNode;
  /** Its title stands beside what little there is to say, so that the other parts get the room. */
  isLow?: boolean;
  children: ReactNode;
}) {
  const isNow = phase === now;
  const isDone = now !== null && ORDER.indexOf(phase) < ORDER.indexOf(now);
  const note = isDone && !(isLow && aside) ? 'Done' : aside;
  return (
    <BoardPart
      aria-label={PHASES[phase]}
      aria-current={isNow ? 'step' : undefined}
      className={`board-box ${isLow ? 'flex items-stretch' : ''} ${isNow ? 'board-now' : ''}`}
    >
      <div
        className={`board-phase board-phase-${phase} ${note || says ? '' : 'board-phase-twig'} flex items-center justify-between px-1.5 ${isLow ? `m-px ${aside ? 'w-29' : note ? 'w-25' : 'w-21.5'} shrink-0 flex-wrap content-center gap-x-0.5` : 'mx-px mt-px gap-x-2'}`}
      >
        <h3 className="font-heading text-sm leading-4.5">{PHASES[phase]}</h3>
        {says && <span className="board-brief flex-1">{says}</span>}
        {note && (
          <span className="ml-auto flex items-center gap-1 text-[0.6875rem] font-semibold">{note}</span>
        )}
        {onward && <span className="-mr-1 flex empty:hidden">{onward}</span>}
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1 gap-y-0.5 px-1.5 py-0.5 text-xs">
        <NotNow value={now !== null && !isNow}>{children}</NotNow>
      </div>
    </BoardPart>
  );
}
