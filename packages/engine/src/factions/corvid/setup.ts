import type { FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat, Suit } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { canPlace, clearingsOf, suitsOf, warriorsAt } from '../../rules/queries.ts';

const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];

/** Clearings of a suit that has no warrior yet. */
function openPlaces(g: Game, seat: Seat): ClearingId[] {
  const places = clearingsOf(g);
  const taken = places.filter((at) => warriorsAt(g, at, seat) > 0).flatMap((at) => suitsOf(g, at));
  const missing = SUITS.filter((suit) => !taken.includes(suit));
  return places.filter(
    (at) => suitsOf(g, at).some((suit) => missing.includes(suit)) && canPlace(g, seat, 'warrior', at),
  );
}

/** Law 13.3.2: in any order. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const places = openPlaces(c, seat);
    if (places.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'corvid.scatter',
      lawRef: '13.3.2',
      prompt: 'Place a warrior in one clearing of each suit.',
      options: places.map((at) => ({
        id: `scatter:${at}`,
        action: 'scatter',
        label: 'Place a warrior',
        subject: { type: 'warrior', seat },
        from: { at: 'supply', seat },
        to: inClearing(at),
      })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
    placePieces(c, seat, 'warrior', o.to.clearing);
  },
};
