import { getCard } from '../../content/index.ts';
import type { Step } from '../../core/automaton.ts';
import { orderPlace, scores } from './acts.ts';
import { levelOf } from './options.ts';
import { canCraft, craftForFree, discardOrder, orderOf, orderZone, revealOrder } from './order.ts';
import { buyCard } from './services.ts';

/** Birdsong begins alike for almost all of them: they reveal the order card and craft its item. */
export const revealStep = (law: string): Step => ({
  law,
  name: 'Reveal the order card',
  acts: (_g, { seat, done }) =>
    done.length > 0
      ? []
      : [
          {
            id: 'reveal',
            action: 'reveal',
            label: 'Reveal the order card',
            from: { at: 'deck' },
            to: orderPlace(seat),
            run: (c) => void revealOrder(c, seat),
          },
        ],
});
export const craftStep = (law: string): Step => ({
  law,
  name: 'Craft its item',
  acts(g, { seat, done }) {
    const card = orderOf(g, seat);
    if (done.includes('craft') || card === null) return [];
    if (!canCraft(g, seat, card)) return buyCard(g, seat, card, orderZone(seat));
    return [
      {
        id: 'craft',
        action: 'craft',
        label: `Craft ${getCard(card).name}`,
        subject: { type: 'card', card },
        points: 1,
        run: (c) => craftForFree(c, seat, card),
      },
    ];
  },
});
export const discardStep = (law: string): Step => ({
  law,
  name: 'Discard the order card',
  does: (c, { seat }) => discardOrder(c, seat),
});
/** What every nightmare scores at the end of Evening. */
export const nightmareStep = scores(
  '3.3.1',
  'Nightmare',
  (g, seat) => (levelOf(g, seat) === 'nightmare' ? 1 : 0),
  'their difficulty',
);
