import type { Seat, Subject } from '@root/engine';
import type { ReactNode } from 'react';
import { thingOf } from '../lib/choose.ts';
import { useGrab } from './useDrag.ts';

/** Short labelled values that wrap. `title` says in full what a short label means. */
export const Facts = ({ children }: { children: ReactNode }) => (
  <dl className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">{children}</dl>
);

interface FactProps {
  label: string;
  title?: string;
  children: ReactNode;
  /** From `useGrab`, if what it counts can be dragged. */
  grab?: ReturnType<typeof useGrab>;
}
export function Fact({ label, title, children, grab }: FactProps) {
  return (
    <div title={title} {...grab} className="flex items-center gap-1 whitespace-nowrap">
      <dt className="text-muted">{label}</dt>
      <dd className="inline-flex items-center gap-1 font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

type Piece = Pick<Extract<Subject, { type: 'piece' }>, 'kind' | 'name'>;

/** Says how many of a piece a seat has in its supply. They can be dragged onto the map from here. */
export function SupplyFact({ seat, piece, ...fact }: FactProps & { seat: Seat; piece: 'warrior' | Piece }) {
  const subject: Subject =
    piece === 'warrior' ? { type: 'warrior', seat } : { type: 'piece', seat, ...piece };
  const grab = useGrab(thingOf(subject), thingOf({ at: 'supply', seat }));
  return <Fact {...fact} grab={grab} />;
}
