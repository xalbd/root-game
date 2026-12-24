import type { ClearingId, Seat } from '@root/engine';
import type { ReactNode } from 'react';
import { thingOf } from '../lib/choose.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import { TOKEN } from './boardGeometry.ts';

/** A token on the map that one choice is about, such as a plot to flip or to guess. A click on it makes that choice. */
export function TokenAsked({
  seat,
  name,
  at,
  children,
}: {
  seat: Seat;
  name: string;
  at: ClearingId;
  children: ReactNode;
}) {
  const { decision, draft } = useAsked();
  const token = thingOf({ type: 'piece', seat, kind: 'token', name });
  const about = decision?.options.filter(
    (o) =>
      o.subject &&
      thingOf(o.subject) === token &&
      o.from === undefined &&
      o.to?.at === 'clearing' &&
      o.to.clearing === at,
  );
  const [option, another] = draft.steps.length === 0 ? (about ?? []) : [];
  if (!option || another) return children;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: with the keyboard, the clearing around it offers the same
    <g
      data-token-asked=""
      className="cursor-pointer"
      onClick={(e) => {
        e.stopPropagation();
        gesture({ type: 'pick', picks: { id: option.id } });
      }}
    >
      <g className="can-rim">
        <circle r={TOKEN / 2 + 7} fill="var(--color-can)" />
        <circle r={TOKEN / 2 + 3} fill="#fff" />
      </g>
      {children}
    </g>
  );
}
