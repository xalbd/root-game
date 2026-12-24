import type { Ctx } from '../core/module.ts';
import type { Item, ItemPiece } from '../core/types.ts';
import { at, clearingsOf } from './queries.ts';

const RUIN_ITEMS: Item[] = ['bag', 'boot', 'hammer', 'sword'];

/** Law 9.3.4 and 14.3.3: one of the items marked "R" under each ruin, unless that has been done. */
export function fillRuins(c: Ctx) {
  const ruins = clearingsOf(c).filter((x) => at(c, x).ruin);
  if (ruins.some((x) => at(c, x).ruin?.items.length)) return;
  const items = c.shuffle(RUIN_ITEMS.map((item): ItemPiece => ({ id: `ruin-${item}`, item })));
  c.emit({ type: 'ruinsFilled', items: Object.fromEntries(ruins.map((x, i) => [x, items.slice(i, i + 1)])) });
}
