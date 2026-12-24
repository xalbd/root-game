import type { Option } from '../../core/decisions.ts';
import type { EffectModule, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat } from '../../core/types.ts';
import {
  askForCard,
  clearingsOf,
  doesRule,
  getCard,
  inClearing,
  isPresent,
  matchesClearing,
  placeName,
  spend,
  subjectCard,
  suitsOf,
} from '../../kit.ts';
import { cardOf } from '../shared.ts';

const FRAME = 'silver-tongue';
type Talk = { seat: Seat; card: CardId; at: ClearingId; menu: number; step: string };

const places = (g: Game, seat: Seat): ClearingId[] =>
  clearingsOf(g).filter((at) => isPresent(g, at, seat) && !doesRule(g, seat, at));

/** "Any one effect" is what the player chooses next from the menu where they use this. */
export const silverTongue: EffectModule = {
  id: FRAME,
  frames: {
    [FRAME]: {
      enter(c, f) {
        const { seat, card, at } = f.data as Talk;
        askForCard(c, {
          seat,
          kind: FRAME,
          lawRef: '4.1.3',
          prompt: `Silver-Tongue: spend it or a card that matches ${placeName(c, at)}.`,
          action: 'spend',
          verb: 'Spend',
          to: { zone: 'discard' },
          fits: (x) => matchesClearing(c, x, at),
          more: [
            {
              id: `spend:${card}`,
              action: 'spend',
              label: `Spend ${getCard(card).name}`,
              subject: { type: 'card', card },
              from: { at: 'play', seat },
              to: { at: 'discard' },
            },
          ],
        });
      },
      answer(c, f, _d, o) {
        const { seat, at, menu, step } = f.data as Talk;
        c.pop();
        const zone = o.from?.at === 'play' ? 'play' : 'hand';
        spend(c, seat, subjectCard(o), suitsOf(c, at), { zone, seat });
        c.emit({ type: 'ruleTreated', seat, at, menu, step });
      },
    },
  },
  hooks: {
    phaseAction: {
      phase: 'every',
      at: 'menu',
      options: (g, { seat }) =>
        places(g, seat).map(
          (at): Option => ({
            id: at,
            action: 'use',
            label: 'Treat as ruled by you during your next action',
            to: inClearing(at),
          }),
        ),
      use(c, self, o) {
        const menu = c.s.stack.at(-1);
        if (o.to?.at !== 'clearing' || !menu) throw new Error(`${o.id} is nowhere`);
        c.push(FRAME, 'ask', {
          seat: self.seat,
          card: cardOf(self),
          at: o.to.clearing,
          menu: menu.id,
          step: menu.step,
        } satisfies Talk);
      },
    },
  },
};
