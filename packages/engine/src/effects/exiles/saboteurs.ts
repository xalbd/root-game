import type { Option } from '../../core/decisions.ts';
import type { EffectModule } from '../../core/module.ts';
import { discard, enemyPlayersOf, getCard, seatOf, subjectCard } from '../../kit.ts';
import { discardSelf, targetOf } from '../shared.ts';

export const saboteurs: EffectModule = {
  id: 'saboteurs',
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'start',
      options: (g, { seat, card: self }) =>
        enemyPlayersOf(g, seat).flatMap((target) =>
          seatOf(g, target)
            // An activated dominance card isn't crafted.
            .play.filter((card) => getCard(card).kind === 'effect')
            .map(
              (card): Option => ({
                id: card,
                action: 'use',
                label: `Discard ${getCard(card).name} of`,
                subject: { type: 'card', card },
                from: { at: 'play', seat: target },
                to: { at: 'discard' },
                target,
                ...(self && { card: self }),
              }),
            ),
        ),
      use(c, self, o) {
        discardSelf(c, self);
        discard(c, self.seat, subjectCard(o), { zone: 'play', seat: targetOf(o) });
      },
    },
  },
};
