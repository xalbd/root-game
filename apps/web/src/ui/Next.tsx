import type { ReactNode } from 'react';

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
    <span className="sr-only">Next: </span>
    {children}
    <span className="sr-only">, </span>
    <span className="min-w-7 text-right">+{points}</span>
  </span>
);
