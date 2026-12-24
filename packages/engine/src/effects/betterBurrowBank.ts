import type { Ctx, EffectModule, FrameHandler } from '../core/module.ts';
import type { Seat } from '../core/types.ts';
import { drawCards, enemyPlayersOf } from '../kit.ts';
import { canDraw, seatOptions, targetOf } from './shared.ts';

const FRAME = 'better-burrow-bank';

/** The owner has drawn, and chooses who else does knowing the card. */
const share: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const enemies = enemyPlayersOf(c, seat);
    const [only] = enemies;
    if (!canDraw(c) || only === undefined) return c.pop();
    if (enemies.length === 1) return give(c, only);
    c.ask({
      seat,
      kind: FRAME,
      lawRef: '21.8',
      prompt: 'Better Burrow Bank: choose an enemy to draw one card',
      options: seatOptions(enemies, 'Extra card for'),
      unavailable: [],
    });
  },
  answer: (c, _f, _d, o) => give(c, targetOf(o)),
};
function give(c: Ctx, to: Seat) {
  c.pop();
  drawCards(c, to);
}

export const betterBurrowBank: EffectModule = {
  id: 'better-burrow-bank',
  frames: { [FRAME]: share },
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'start',
      options: (g) =>
        canDraw(g) ? [{ id: 'use', action: 'use', label: 'Draw a card, then an enemy does' }] : [],
      use(c, { seat }) {
        c.push(FRAME, 'share', { seat });
        drawCards(c, seat);
      },
    },
  },
};
