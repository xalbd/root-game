import type { ReactNode } from 'react';
import { LaurelIcon } from './board/Laurel.tsx';

/** What the next piece from a track costs, and the points it scores, below each other in every row. */
export const Next = ({
  title,
  points,
  children,
}: {
  title: string;
  points: number | null;
  children: ReactNode;
}) => (
  <span title={title} className="inline-flex items-center gap-1 text-sm leading-5 font-bold tabular-nums">
    <span className="mr-0.5 text-xs font-normal text-muted">
      Next<span className="sr-only">: </span>
    </span>
    {children}
    <span className="sr-only">, </span>
    <span className="ml-1.5 inline-flex min-w-10 items-center justify-end gap-0.5">
      <LaurelIcon />+{points}
    </span>
  </span>
);
