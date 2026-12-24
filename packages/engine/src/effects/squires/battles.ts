import type { EffectModule } from '../../core/module.ts';
import {
  addHits,
  canPlace,
  drawInto,
  inClearing,
  inSupply,
  isOfClearing,
  moveOptions,
  placePieces,
  takeMove,
} from '../../kit.ts';
import { cardOf, discardSelf, returnSelf } from '../shared.ts';
import { KEEP, type Keep, keepOrSpend } from './keepOrSpend.ts';

export const boldLeadership: EffectModule = {
  id: 'bold-leadership',
  frames: { [KEEP]: keepOrSpend },
  hooks: {
    extraHits: (_g, { seat }, b) => (b.attacker === seat ? { name: 'Bold Leadership', count: 1 } : null),
    onBattleEnd: (_g, { seat, card }, b) =>
      // Without a roll, no hit was added (Law 4.3.1.2).
      b.attacker === seat && b.dice && card
        ? [
            {
              because: seat,
              kind: KEEP,
              step: 'ask',
              data: { seat, card, at: b.at } satisfies Keep,
              label: 'Bold Leadership',
            },
          ]
        : [],
  },
};

export const tactician: EffectModule = {
  id: 'tactician',
  hooks: {
    battleAction: {
      when: 'beforeRoll',
      options: (g, { seat }, b) =>
        moveOptions(g, seat).filter((o) => o.to?.at === 'clearing' && o.to.clearing === b.at),
      use(c, self, _b, o, param) {
        returnSelf(c, self);
        takeMove(c, self.seat, o, param);
      },
    },
  },
};

export const lookouts: EffectModule = {
  id: 'lookouts',
  hooks: {
    battleAction: {
      when: 'beforeRoll',
      side: 'defender',
      must: true,
      options: (g, { seat }, { at }) =>
        inSupply(g, seat, 'warrior') > 0 && canPlace(g, seat, 'warrior', at)
          ? [
              {
                id: 'use',
                action: 'use',
                label: 'Place a warrior',
                subject: { type: 'warrior', seat },
                from: { at: 'supply', seat },
                to: inClearing(at),
              },
            ]
          : [],
      use(c, self, { at }) {
        c.push(KEEP, 'ask', { seat: self.seat, card: cardOf(self), at } satisfies Keep);
        placePieces(c, self.seat, 'warrior', at);
      },
    },
  },
};

export const theFaithful: EffectModule = {
  id: 'the-faithful',
  hooks: {
    battleAction: {
      when: 'afterRoll',
      options: () => [
        { id: 'use', action: 'use', label: 'Deal an extra hit, then turn over the top card of the deck' },
      ],
      use(c, self, b) {
        addHits(b, self.seat, 1, 'The Faithful');
        const top = drawInto(c, { zone: 'discard' });
        if (top === null || !isOfClearing(c, top, b.at)) discardSelf(c, self);
      },
    },
  },
};

export const miceInABush: EffectModule = { id: 'mice-in-a-bush', hooks: { ambushesFor: 1 } };
