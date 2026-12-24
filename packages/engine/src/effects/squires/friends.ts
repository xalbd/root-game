import type { EffectModule } from '../../core/module.ts';
import type { ClearingSuit } from '../../core/types.ts';

/** Once each turn, whoever's it is, a card of this suit can be spent or revealed as another. */
export const friendOf = (suit: ClearingSuit, plural: string): EffectModule => ({
  id: `friend-of-the-${plural}`,
  family: 'Friend',
  hooks: { wild: { suit, per: 'turn' } },
});
