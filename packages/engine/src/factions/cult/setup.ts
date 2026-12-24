import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { adjacentTo, placeName, suitsOf } from '../../rules/queries.ts';
import { cornerOptions, garrison, startingCorners } from '../corners.ts';
import { gardenName, SUITS } from './board.ts';

/** Law 10.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    if (f.step === 'outcast') return askForOutcast(c, seat);
    if (f.step === 'garden') return askForGarden(c, seat, (f.data as Settling).at);
    const corners = startingCorners(c, seat);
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
    if (o.to?.at === 'clearing')
      return o.subject?.type === 'piece'
        ? plant(c, seat, o.to.clearing, o.subject.name)
        : settle(c, seat, o.to.clearing);
    const suit = SUITS.find((x) => o.id === `outcast:${x}`);
    if (!suit) throw new Error(`${o.id} is no suit`);
    c.emit({ type: 'faction', seat, event: { type: 'outcast', suit, hated: false } });
    c.pop();
  },
};

function settle(c: Ctx, seat: Seat, at: ClearingId) {
  c.emit({ type: 'startingClearing', seat, at });
  placePieces(c, seat, 'warrior', at, 4);
  const [suit, ...others] = SUITS.filter((x) => suitsOf(c, at).includes(x));
  if (suit === undefined || others.length > 0) return c.goto('garden', { seat, at } satisfies Settling);
  plant(c, seat, at, gardenName(suit));
}

type Settling = { seat: Seat; at: ClearingId };
/** Law 10.3.2: any that matches, where the Lost City or another landmark adds suits. */
function askForGarden(c: Ctx, seat: Seat, at: ClearingId) {
  c.ask({
    seat,
    kind: 'cult.garden',
    lawRef: '10.3.2',
    prompt: `Choose your first garden, in ${placeName(c, at)}.`,
    options: SUITS.filter((suit) => suitsOf(c, at).includes(suit)).map((suit) => ({
      id: gardenName(suit),
      action: 'garden',
      label: `${suit.charAt(0).toUpperCase()}${suit.slice(1)} garden`,
      subject: { type: 'piece', seat, kind: 'building', name: gardenName(suit) },
      to: inClearing(at),
    })),
    unavailable: [],
  });
}
function plant(c: Ctx, seat: Seat, at: ClearingId, garden: string) {
  placePieces(c, seat, garden, at);
  garrison(c, seat, adjacentTo(c, at), 1);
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
