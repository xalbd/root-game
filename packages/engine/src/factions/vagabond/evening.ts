import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { Json, Seat } from '../../core/types.ts';
import { drawAndDiscard } from '../../rules/cards.ts';
import { pawnAt } from '../../rules/queries.ts';
import {
  carriedItems,
  damagedItems,
  drawCount,
  itemLimit,
  itemsOf,
  pickedItems,
  pickItems,
} from './items.ts';
import { othersOf, record, relationOf } from './state.ts';

export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'capacity') return checkCapacity(c, seat);
    if (othersOf(c, seat).some((x) => relationOf(c, seat, x).aided > 0)) {
      record(c, seat, { type: 'aidsExpired' });
    }
    if (pawnAt(c, seat)?.at === 'forest') rest(c, seat);
    c.goto('capacity');
    drawAndDiscard(c, seat, drawCount(c, seat), '9.6.3');
  },
  answer(c, _f, { seat }, _o, param) {
    removeItems(c, seat, param);
  },
};

/** Law 9.6.1. Only damaged items: others stay exhausted. */
function rest(c: Ctx, seat: Seat) {
  const ids = damagedItems(c, seat).map((i) => i.id);
  if (ids.length === 0) return;
  c.emit({ type: 'named', seat, name: 'Rest in the forest' });
  c.emit({ type: 'itemsChanged', seat, ids, damaged: false, exhausted: false });
}

/** Law 9.6.4. Removing items never changes the limit, because those on a track can't be chosen. */
function overLimit(g: Game, seat: Seat) {
  const carried = carriedItems(g, seat);
  return { carried, limit: itemLimit(g, seat), over: Math.max(0, carried.length - itemLimit(g, seat)) };
}
function checkCapacity(c: Ctx, seat: Seat) {
  const { carried, limit, over } = overLimit(c, seat);
  const choice = pickItems(carried, over);
  if (!choice.param) return removeItems(c, seat, undefined);
  c.ask({
    seat,
    kind: 'vagabond.capacity',
    lawRef: '9.6.4',
    prompt:
      `You can carry ${limit} items. Choose ${over === 1 ? 'one' : over} to lose for good. ` +
      'Face-up items on a track are safe.',
    options: [
      { id: 'remove', action: 'removeItems', label: 'Remove', from: { at: 'items', seat }, ...choice },
    ],
    unavailable: [],
  });
}
function removeItems(c: Ctx, seat: Seat, param: Json | undefined) {
  c.pop();
  const { carried, over } = overLimit(c, seat);
  const chosen = pickedItems(carried, over, param);
  if (chosen.length > 0) c.emit({ type: 'named', seat, name: 'Too many items to carry' });
  for (const { id, item } of itemsOf(c, seat).filter((i) => chosen.includes(i.id))) {
    c.emit({ type: 'itemMoved', item: { id, item }, from: { zone: 'seat', seat }, to: { zone: 'box' } });
  }
}
