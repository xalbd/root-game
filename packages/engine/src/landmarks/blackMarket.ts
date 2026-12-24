import type { Option } from '../core/decisions.ts';
import type { LandmarkModule } from '../core/module.ts';
import { subjectCard } from '../rules/cards.ts';
import { handOf, isPresent } from '../rules/queries.ts';
import { landmarkAt } from './place.ts';

const ID = 'blackmarket';
const CARDS = 3;
const PLACES = ['first', 'second', 'third'];

/** The cards next to it have places, so that whoever put one there can find it again. */
export const blackMarket: LandmarkModule = {
  id: ID,
  placed: (c) => c.emit({ type: 'marketStocked', cards: c.s.deck.slice(-CARDS) }),
  hooks: {
    phaseAction: {
      phase: 'every',
      at: 'menu',
      options(g, { seat }) {
        const at = landmarkAt(g, ID);
        if (at === undefined || !isPresent(g, at, seat)) return [];
        return handOf(g, seat).flatMap((card) =>
          (g.s.market ?? []).map(
            (_, slot): Option => ({
              id: `${slot}:${card}`,
              action: 'swap',
              label: `swap for the ${PLACES[slot]} card`,
              subject: { type: 'card', card },
              from: { at: 'hand', seat },
              to: { at: 'market', slot },
            }),
          ),
        );
      },
      use(c, { seat }, o) {
        const slot = o.to?.at === 'market' ? o.to.slot : -1;
        const takes = c.s.market?.[slot]?.card;
        if (!takes) throw new Error('there is no such card at the Black Market');
        c.emit({ type: 'marketSwapped', seat, slot, gives: subjectCard(o), takes });
      },
    },
  },
};
