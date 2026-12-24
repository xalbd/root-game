import type { EffectModule } from '../../core/module.ts';
import { craftFor, getCard, obstacle } from '../../kit.ts';

/** A card that can't be crafted, such as an ambush, is only drawn. */
export const stewards: EffectModule = {
  id: 'stewards',
  craft(c, { seat }) {
    const card = c.s.pond?.at(-1);
    if (card === undefined) return;
    c.emit({ type: 'cardMoved', card, from: { zone: 'pond' }, to: { zone: 'hand', seat } });
    if ('cost' in getCard(card) && obstacle(c, seat, card) === null) craftFor(c, seat, card);
  },
};
