import { HAND_LIMIT, type SeatView } from '@root/engine';
import type { ComponentProps } from 'react';
import { count } from '../../lib/names.ts';
import type { Order } from './Step.tsx';

/** How the turn ends: "draw 2, keep 5". Before drawing, with more cards than fit, "draw 2, discard 1" instead. */
export function DrawAndKeep({
  seat,
  draw,
  itemLimit,
  willDraw,
}: {
  seat: SeatView;
  draw: number;
  /** For whoever can only carry so many. */
  itemLimit?: number;
  willDraw: boolean;
}) {
  const over = willDraw ? seat.handCount + draw - HAND_LIMIT : 0;
  const draws = draw === 0 ? '' : `draw ${draw}, `;
  if (over <= 0)
    return `${draws}keep ${HAND_LIMIT}${itemLimit === undefined ? '' : ` cards, ${itemLimit} items`}`;
  return (
    <>
      {draws}
      <strong
        className="font-bold whitespace-nowrap"
        title={`With ${count(seat.handCount, 'card')} in hand${draw === 0 ? '' : ` and ${draw} more`}, ${over} would be over the limit of ${HAND_LIMIT}`}
      >
        discard {over}
      </strong>
      {itemLimit !== undefined && `, keep ${itemLimit} items`}
    </>
  );
}

/** The same with its number, for the title of the Evening. */
export const Ends = ({ step, ...props }: ComponentProps<typeof DrawAndKeep> & { step: Order }) => (
  <span className="tracking-tight whitespace-nowrap">
    <span className="font-heading font-normal">{step}</span> <DrawAndKeep {...props} />
  </span>
);
