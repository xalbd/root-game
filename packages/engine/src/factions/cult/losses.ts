import type { FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { discard } from '../../rules/cards.ts';
import { battleIn } from '../../rules/inBattle.ts';
import { handOf } from '../../rules/queries.ts';
import { isGarden } from './board.ts';

type Loss = { seat: Seat; count: number };
const sum = (pieces: Removal['pieces']) => pieces.reduce((n, p) => n + p.count, 0);

/** Law 10.2.3 and 10.2.5. */
export function lossTriggers(g: Game, seat: Seat, { cause, pieces }: Removal): Trigger[] {
  const own = pieces.filter((p) => p.seat === seat);
  const fallen = sum(own.filter((p) => p.kind === 'warrior'));
  const gardens = sum(own.filter((p) => isGarden(p.name)));
  const found: Trigger[] = [];
  if (fallen > 0 && cause === 'battle' && battleIn(g)?.defender === seat) {
    const data: Loss = { seat, count: fallen };
    found.push({
      because: seat,
      kind: 'cult.revenge',
      step: 'gain',
      data,
      label: 'Revenge (warriors become acolytes)',
      independent: true,
    });
  }
  if (gardens > 0) {
    const data: Loss = { seat, count: gardens };
    found.push({
      because: seat,
      kind: 'cult.fear',
      step: 'discard',
      data,
      label: 'Fear of the Faithful (the Cult discards at random)',
    });
  }
  return found;
}

/** Law 10.2.3: to the Acolytes box instead of the supply. */
export const revenge: FrameHandler = {
  enter(c, f) {
    const { seat, count } = f.data as Loss;
    c.pop();
    c.emit({ type: 'warriorsBoxed', seat, count });
  },
};

/** Law 10.2.5: a random card for each garden. */
export const fear: FrameHandler = {
  enter(c, f) {
    const { seat, count } = f.data as Loss;
    c.pop();
    if (handOf(c, seat).length > 0) c.emit({ type: 'named', seat, name: 'Fear of the Faithful' });
    for (let i = 0; i < count; i++) {
      const hand = handOf(c, seat);
      const card = hand[c.random(Math.max(1, hand.length))];
      if (card !== undefined) discard(c, seat, card);
    }
  },
};
