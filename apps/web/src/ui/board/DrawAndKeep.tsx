import { HAND_LIMIT, type SeatView } from '@root/engine';
import { count } from '../../lib/names.ts';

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
  if (over <= 0)
    return `draw ${draw}, keep ${HAND_LIMIT}${itemLimit === undefined ? '' : ` cards, ${itemLimit} items`}`;
  return (
    <>
      draw {draw},{' '}
      <strong
        className="font-bold whitespace-nowrap"
        title={`With ${count(seat.handCount, 'card')} in hand and ${draw} more, ${over} would be over the limit of ${HAND_LIMIT}`}
      >
        discard {over}
      </strong>
      {itemLimit !== undefined && `, keep ${itemLimit} items`}
    </>
  );
}
