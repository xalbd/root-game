import type { Ctx, Game } from '../../core/module.ts';
import type { HeldItem, Seat } from '../../core/types.ts';
import { damagedItems, undamagedItems } from '../vagabond/items.ts';
import { hasTrait } from './options.ts';

/** Law of Rootbotics 7.2.4: with this many items, one more lies on the Battle Track. */
export const TRACK = [6, 9, 12];

const isQuesting = (g: Game, seat: Seat) => hasTrait(g, seat, 'questing');
/** 7.2.4: exhausted items go there first. With Questing the damaged ones count too. */
export function trackItems(g: Game, seat: Seat): HeldItem[] {
  const items = undamagedItems(g, seat);
  const count = items.length + (isQuesting(g, seat) ? damagedItems(g, seat).length : 0);
  const spaces = TRACK.filter((n) => count >= n).length;
  return items.toSorted((a, b) => Number(b.exhausted) - Number(a.exhausted)).slice(0, spaces);
}
/** What he can exhaust. */
export function usableItems(g: Game, seat: Seat): HeldItem[] {
  const track = trackItems(g, seat);
  return undamagedItems(g, seat).filter((x) => !x.exhausted && !track.includes(x));
}
export function exhaustItems(c: Ctx, seat: Seat, count = 1) {
  const items = usableItems(c, seat).slice(0, count);
  if (items.length < count) throw new Error('the Vagabot has too few items');
  c.emit({ type: 'itemsChanged', seat, ids: items.map((x) => x.id), exhausted: true });
}
/** 7.2.5: exhausted items first. Our ruling: with Questing those on the Battle Track can't be damaged. */
export const hitItems = (g: Game, seat: Seat): HeldItem[][] => {
  const safe = isQuesting(g, seat) ? trackItems(g, seat) : [];
  const items = undamagedItems(g, seat).filter((x) => !safe.includes(x));
  return [items.filter((x) => x.exhausted), items.filter((x) => !x.exhausted)];
};
/** 7.5.5: unexhausted items first. Each stays on the side that it shows. */
export function repairItems(c: Ctx, seat: Seat, count = 1) {
  const items = damagedItems(c, seat).toSorted((a, b) => Number(a.exhausted) - Number(b.exhausted));
  const ids = items.slice(0, count).map((x) => x.id);
  if (ids.length > 0) c.emit({ type: 'itemsChanged', seat, ids, damaged: false });
}
