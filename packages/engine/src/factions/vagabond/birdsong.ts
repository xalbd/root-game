import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { Json, Seat } from '../../core/types.ts';
import { itemsOf, onTrack, pickedItems, pickItems } from './items.ts';
import { slipOptions, takeSlip } from './travel.ts';

/**
 * Law 9.4.1. All at once, because flipping tea doesn't add to it. Damaged items count, since they are exhausted
 * too: they stay in the Damaged box, but on the side they now show (9.5.7).
 */
function refreshing(g: Game, seat: Seat) {
  const exhausted = itemsOf(g, seat).filter((i) => i.exhausted);
  return { exhausted, count: Math.min(exhausted.length, 2 * onTrack(g, seat, 'tea').length + 3) };
}
function refresh(c: Ctx, seat: Seat, param: Json | undefined) {
  const { exhausted, count } = refreshing(c, seat);
  c.goto('slip');
  if (count === 0) return;
  c.emit({ type: 'itemsChanged', seat, ids: pickedItems(exhausted, count, param), exhausted: false });
}

export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'slip') {
      return c.ask({
        seat,
        kind: 'vagabond.slip',
        lawRef: '9.4.2',
        prompt: 'Slip into a clearing or forest next to you for free, or stay where you are.',
        options: [...slipOptions(c, seat), { id: 'stay', action: 'stay', label: 'Stay here' }],
        unavailable: [],
      });
    }
    const { exhausted, count } = refreshing(c, seat);
    const choice = pickItems(exhausted, count);
    if (!choice.param) return refresh(c, seat, undefined);
    c.ask({
      seat,
      kind: 'vagabond.refresh',
      lawRef: '9.4.1',
      prompt: `Choose ${count} items to flip face up.`,
      options: [{ id: 'refresh', action: 'refresh', label: 'Refresh', ...choice }],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (o.action === 'refresh') return refresh(c, seat, param);
    c.pop();
    if (o.action === 'slip') takeSlip(c, seat, o, param);
  },
};
