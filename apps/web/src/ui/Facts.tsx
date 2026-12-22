import type { ReactNode } from 'react';

/** Short labelled values that wrap. `title` says in full what a short label means. */
export const Facts = ({ children }: { children: ReactNode }) => (
  <dl className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">{children}</dl>
);

export function Fact({ label, title, children }: { label: string; title?: string; children: ReactNode }) {
  return (
    <div title={title} className="flex items-center gap-1 whitespace-nowrap">
      <dt className="text-muted">{label}</dt>
      <dd className="inline-flex items-center gap-1 font-semibold tabular-nums">{children}</dd>
    </div>
  );
}
