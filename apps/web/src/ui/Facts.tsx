import type { Seat, Subject } from '@root/engine';
import type { ReactNode } from 'react';
import { thingOf } from '../lib/choose.ts';
import { useGrab } from './useDrag.ts';

/** Large numbers in a row. */
export const Facts = ({ children }: { children: ReactNode }) => (
  <dl className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs in-data-tight:gap-x-2">{children}</dl>
);

interface FactProps {
  /** What it is, for screen readers. */
  label: string;
  /** Says in full what it is, on pointing at it. */
  title?: string;
  /** Says what it is at a glance. */
  icon?: ReactNode;
  /** The word after the number, if the icon isn't enough. */
  unit?: string;
  /** Its row has room for the word even on a tight board. */
  keepsUnit?: boolean;
  children: ReactNode;
  /** From `useGrab`, if what it counts can be dragged. */
  grab?: ReturnType<typeof useGrab>;
}
export function Fact({ label, title, icon, unit, keepsUnit, children, grab }: FactProps) {
  return (
    <div title={title ?? label} {...grab} className="flex items-center gap-1 whitespace-nowrap">
      <dt className={icon || unit ? 'sr-only' : 'text-muted'}>{label}</dt>
      <dd className="inline-flex items-center gap-1">
        {icon}
        <span className="text-base leading-5 font-bold tabular-nums">{children}</span>
        {unit && (
          <span
            aria-hidden="true"
            className={`text-muted ${icon && !keepsUnit ? 'in-data-tight:hidden' : ''}`}
          >
            {unit}
          </span>
        )}
      </dd>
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
