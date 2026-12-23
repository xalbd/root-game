import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat, Suit } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import { adjacentTo, suitsOf } from '../../rules/queries.ts';
import { cornerOptions, startingCorners } from '../corners.ts';
import { gardenName, SUITS } from './board.ts';

/** Law 10.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    if (f.step === 'outcast') return askForOutcast(c, seat);
    const corners = startingCorners(c);
    const [only] = corners;
    if (only !== undefined && corners.length === 1) return settle(c, seat, only);
    c.ask({
      seat,
      kind: 'cult.corner',
      lawRef: '10.3.2',
      prompt:
        'Choose the corner where you start, with a garden and four warriors. Each clearing next to it gets one.',
      options: cornerOptions(seat, corners, { type: 'warrior', seat }),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.to?.at === 'clearing') return settle(c, seat, o.to.clearing);
    const suit = SUITS.find((x) => o.id === `outcast:${x}`);
    if (!suit) throw new Error(`${o.id} is no suit`);
    c.emit({ type: 'faction', seat, event: { type: 'outcast', suit, hated: false } });
    c.pop();
  },
};

function settle(c: Ctx, seat: Seat, at: ClearingId) {
  c.emit({ type: 'startingClearing', seat, at });
  placePieces(c, seat, 'warrior', at, 4);
  placePieces(c, seat, gardenName(suitsOf(c, at)[0] as Suit), at);
  for (const next of adjacentTo(c, at)) placePieces(c, seat, 'warrior', next);
  c.goto('outcast');
}

/** Law 10.3.3. */
function askForOutcast(c: Ctx, seat: Seat) {
  c.ask({
    seat,
    kind: 'cult.outcast',
    lawRef: '10.3.3',
    prompt:
      'Choose the first Outcast. Your conspiracies work in clearings of that suit, and so does crafting.',
    options: SUITS.map((suit) => ({
      id: `outcast:${suit}`,
      action: 'outcast',
      label: suit === 'fox' ? 'Foxes' : suit === 'rabbit' ? 'Rabbits' : 'Mice',
    })),
    unavailable: [],
  });
}
