import type { FrameHandler } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { canPlace, clearingsOf, cornersOf } from '../../rules/queries.ts';
import { cornerOptions } from '../corners.ts';

const FIRST = 4;
const SECOND = 2;

/** Law 17.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const warrior = { type: 'warrior', seat } as const;
    if (f.step === 'second') {
      const home = c.s.seats[seat]?.home;
      return c.ask({
        seat,
        kind: 'council.second',
        lawRef: '17.3.2',
        prompt: `Choose another clearing for ${SECOND} more warriors.`,
        options: clearingsOf(c)
          .filter((at) => at !== home && canPlace(c, seat, 'warrior', at))
          .map((at) => ({
            id: `place:${at}`,
            action: 'place',
            label: `Place ${SECOND} warriors`,
            subject: warrior,
            from: { at: 'supply', seat },
            to: inClearing(at),
          })),
        unavailable: [],
      });
    }
    c.ask({
      seat,
      kind: 'council.corner',
      lawRef: '17.3.2',
      prompt: `Choose the corner where you start, with ${FIRST} warriors.`,
      options: cornerOptions(
        seat,
        cornersOf(c).filter((at) => canPlace(c, seat, 'warrior', at)),
        warrior,
      ),
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
    const at = o.to.clearing;
    if (f.step === 'second') {
      c.pop();
      return placePieces(c, seat, 'warrior', at, SECOND);
    }
    c.emit({ type: 'startingClearing', seat, at });
    placePieces(c, seat, 'warrior', at, FIRST);
    c.goto('second');
  },
};
