import { clearingIn, type Option } from '../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../core/module.ts';
import type { ClearingId, Item, ItemPiece, Seat } from '../core/types.ts';
import { first, seatOf } from './hooks.ts';
import { at as clearing, clearingsOf } from './queries.ts';
import { score } from './score.ts';

const RUIN_ITEMS: Item[] = ['bag', 'boot', 'hammer', 'sword'];
/** What the ids of the items marked "R" begin with, one for each set. */
const MARKS = ['ruin-', 'ruin2-'];
const setOf = (mark: string) => RUIN_ITEMS.map((item): ItemPiece => ({ id: `${mark}${item}`, item }));

/**
 * Law 9.3.4 and 14.3.3: one of the items marked "R" under each ruin, unless that has been done. Two with both sets
 * (9.7.1), also if a second Vagabond only comes once the first set is there.
 */
export function fillRuins(c: Ctx, sets: 1 | 2 = 1) {
  const ruins = clearingsOf(c).filter((x) => clearing(c, x).ruin);
  if (ruins.some((x) => (clearing(c, x).ruin?.items.length ?? 0) >= sets)) return;
  const items = c.shuffle(MARKS.slice(0, sets).flatMap(setOf));
  c.emit({
    type: 'ruinsFilled',
    items: Object.fromEntries(ruins.map((x, i) => [x, items.slice(i * sets, (i + 1) * sets)])),
  });
}

const under = (g: Game, at: ClearingId): ItemPiece[] => clearing(g, at).ruin?.items ?? [];
/** Law 9.7.3: nobody can take a second one of the same type that is marked "R". */
const canTake = (g: Game, seat: Seat, { item }: ItemPiece): boolean =>
  !seatOf(g, seat).items.some((x) => x.item === item && MARKS.some((mark) => x.id.startsWith(mark)));
/** They know what is there, and that they can't take it. Our ruling: then they can't search in vain either. */
export const isKnownUseless = (g: Game, seat: Seat, at: ClearingId): boolean =>
  clearing(g, at).ruin?.seenBy?.includes(seat) === true && !under(g, at).some((x) => canTake(g, seat, x));

type Search = { seat: Seat; at: ClearingId; name?: string; lawRef: string; points?: number };
/** Take an item from a ruin. Whoever finds two looks at them and chooses (Law 9.7.3). */
export function searchRuin(c: Ctx, search: Search) {
  const { seat, at, name } = search;
  const [only, ...more] = under(c, at);
  if (!only) throw new Error('nothing to find here');
  if (more.length > 0) return c.push('ruin.search', 'look', search);
  if (name) c.emit({ type: 'named', seat, name });
  if (canTake(c, seat, only)) return take(c, search, only);
  c.emit({ type: 'ruinSeen', seat, at, items: [only.item] });
  c.emit({ type: 'ruinKept', seat, at });
}
function take(c: Ctx, { seat, at, points }: Search, { id, item }: ItemPiece) {
  const from = { zone: 'ruin', clearing: at } as const;
  const own = first(c, seat, (h) => h.takesItem);
  if (own) own(c, seat, { id, item }, from);
  else c.emit({ type: 'itemMoved', item: { id, item }, from, to: { zone: 'seat', seat } });
  if (under(c, at).length === 0) c.emit({ type: 'ruinRemoved', at });
  if (points) score(c, [{ seat, points, reason: 'exploring a ruin' }]);
}

const LEAVE = 'leave';
export const lookUnder: FrameHandler = {
  enter(c, f) {
    const { seat, at, name, lawRef } = f.data as Search;
    const items = under(c, at);
    if (f.step === 'look') {
      c.goto('take', f.data);
      if (name) c.emit({ type: 'named', seat, name });
      c.emit({ type: 'ruinSeen', seat, at, items: items.map((x) => x.item) });
      return;
    }
    const kinds = [...new Map(items.map((x) => [x.item, x])).values()];
    const free = kinds.filter((x) => canTake(c, seat, x));
    c.ask({
      seat,
      kind: 'ruin.search',
      lawRef,
      prompt:
        free.length > 0
          ? `You look under the ruin in ${clearingIn(at)}. Choose the item that you take. Nobody else sees the other one.`
          : `You look under the ruin in ${clearingIn(at)}, and can take nothing.`,
      options: [
        ...free.map(
          ({ id, item }): Option => ({
            id: `take:${id}`,
            action: 'takeFound',
            label: `Take the ${item}`,
            subject: { type: 'item', id, item },
            to: { at: 'items', seat },
          }),
        ),
        ...(free.length === 0 ? [{ id: LEAVE, action: LEAVE, label: 'Leave them there' }] : []),
      ],
      unavailable: kinds
        .filter((x) => !free.includes(x))
        .map(({ item }) => ({
          action: 'takeFound',
          reason: `There is a ${item} too, but you already have one from another ruin.`,
          lawRef: '9.7.3',
        })),
    });
  },
  answer(c, f, _d, o) {
    c.pop();
    const search = f.data as Search;
    if (o.id === LEAVE) return c.emit({ type: 'ruinKept', seat: search.seat, at: search.at });
    const item = under(c, search.at).find((x) => o.id === `take:${x.id}`);
    if (!item) throw new Error(`${o.id} is not under the ruin`);
    take(c, search, item);
  },
};
