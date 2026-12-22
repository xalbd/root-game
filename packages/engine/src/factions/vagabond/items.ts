import type { Cost, Param } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { HeldItem, Item, Json, Seat } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';

const TRACK_SPACES = 3;
const BASE_LIMIT = 6;
const LIMIT_PER_BAG = 2;

export const itemsOf = (g: Game, seat: Seat): HeldItem[] => seatOf(g, seat).items;
/** Face up and undamaged, so that they can be exhausted (Law 9.2.5). */
export const readyItems = (g: Game, seat: Seat, item?: Item): HeldItem[] =>
  undamagedItems(g, seat, item).filter((i) => !i.exhausted);
export const undamagedItems = (g: Game, seat: Seat, item?: Item): HeldItem[] =>
  itemsOf(g, seat).filter((i) => !i.damaged && (item === undefined || i.item === item));
export const damagedItems = (g: Game, seat: Seat): HeldItem[] => itemsOf(g, seat).filter((i) => i.damaged);

/**
 * Law 9.2.5.1: tea, coins and bags move between track and Satchel by themselves, so where one is follows from its
 * state. Those beyond the third stay in the Satchel.
 */
export const onTrack = (g: Game, seat: Seat, item: 'tea' | 'coins' | 'bag'): HeldItem[] =>
  readyItems(g, seat, item).slice(0, TRACK_SPACES);

/** In the Satchel or the Damaged box, which is what counts towards the limit (Law 9.6.4). */
export function carriedItems(g: Game, seat: Seat): HeldItem[] {
  const tracks = [...onTrack(g, seat, 'tea'), ...onTrack(g, seat, 'coins'), ...onTrack(g, seat, 'bag')];
  return itemsOf(g, seat).filter((i) => !tracks.includes(i));
}
export const itemLimit = (g: Game, seat: Seat): number =>
  BASE_LIMIT + LIMIT_PER_BAG * onTrack(g, seat, 'bag').length;
/** Law 9.6.2. */
export const drawCount = (g: Game, seat: Seat): number => 1 + onTrack(g, seat, 'coins').length;

export function exhaust(c: Ctx, seat: Seat, ids: string[]) {
  if (ids.length > 0) c.emit({ type: 'itemsChanged', seat, ids, exhausted: true });
}
/** Exhaust this many of an item. It makes no difference which, since they are all face up. */
export function pay(c: Ctx, seat: Seat, item: Item, count = 1) {
  const ids = readyItems(c, seat, item).map((i) => i.id);
  if (ids.length < count) throw new Error(`no ${item} to exhaust`);
  exhaust(c, seat, ids.slice(0, count));
}

/** For the option that exhausts them. */
export const costOf = (seat: Seat, items: HeldItem[]): Cost[] =>
  items.map(({ id, item }) => ({
    subject: { type: 'item', id, item },
    from: { at: 'items', seat },
    count: 1,
  }));

/** Nothing to choose if none or all are taken, or if they are all the same. */
const isForced = (items: HeldItem[], size: number) =>
  size === 0 ||
  items.length <= size ||
  new Set(items.map((i) => `${i.item} ${i.exhausted} ${i.damaged}`)).size === 1;

/** What to ask to pick `size` of these items, if the player has a choice. */
export function pickItems(items: HeldItem[], size: number): { param?: Param } {
  if (isForced(items, size)) return {};
  const keys = Object.fromEntries(items.map(({ id, item }) => [id, { type: 'item' as const, id, item }]));
  return { param: { type: 'subset', size, of: items.map((i) => i.id), keys } };
}
/** The answer to `pickItems`, or the only one there is. */
export const pickedItems = (items: HeldItem[], size: number, param: Json | undefined): string[] =>
  isForced(items, size) ? items.slice(0, size).map((i) => i.id) : (param as string[]);
