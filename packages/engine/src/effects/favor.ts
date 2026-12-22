import type { EffectModule, Game } from '../core/module.ts';
import type { Suit } from '../core/types.ts';
import { clearingsOf, removeAllEnemies, suitsOf } from '../kit.ts';

function favor(id: string, suit: Suit): EffectModule {
  const clears = (g: Game) => clearingsOf(g).filter((at) => suitsOf(g, at).includes(suit));
  return { id, clears, craft: (c, { seat }) => removeAllEnemies(c, seat, clears(c)) };
}

export const favors: EffectModule[] = [
  favor('favor-of-the-foxes', 'fox'),
  favor('favor-of-the-mice', 'mouse'),
  favor('favor-of-the-rabbits', 'rabbit'),
];
