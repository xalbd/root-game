import type { EffectModule } from '../core/module.ts';
import type { Suit } from '../core/types.ts';
import { clearingsOf, removeAllEnemies, suitsOf } from '../kit.ts';

const favor = (id: string, suit: Suit): EffectModule => ({
  id,
  craft(c, { seat }) {
    const clearings = clearingsOf(c).filter((at) => suitsOf(c, at).includes(suit));
    removeAllEnemies(c, seat, clearings);
  },
});

export const favors: EffectModule[] = [
  favor('favor-of-the-foxes', 'fox'),
  favor('favor-of-the-mice', 'mouse'),
  favor('favor-of-the-rabbits', 'rabbit'),
];
