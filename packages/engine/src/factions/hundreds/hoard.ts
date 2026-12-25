import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Self } from '../../core/module.ts';
import type { ItemPiece, ItemZone, Seat } from '../../core/types.ts';
import { score } from '../../rules/score.ts';
import { TRACK_LENGTH, type Track, trackOf } from './board.ts';
import { hoardOf } from './state.ts';

/** Law 14.2.4.1. */
export function gain(c: Ctx, seat: Seat, { id, item }: ItemPiece, from: ItemZone) {
  c.emit({ type: 'itemMoved', item: { id, item }, from, to: { zone: 'seat', seat } });
  const track = trackOf(item);
  if (hoardOf(c, seat, track).length > TRACK_LENGTH) c.push('hundreds.overflow', 'ask', { seat, track });
}
/** Out of the game. */
export const giveUp = (c: Ctx, seat: Seat, { id, item }: ItemPiece) =>
  c.emit({ type: 'itemMoved', item: { id, item }, from: { zone: 'seat', seat }, to: { zone: 'box' } });

/** One option for each kind of item, since two of a kind are the same. */
export const giveUpOptions = (items: ItemPiece[], seat: Seat, more: Pick<Option, 'points'> = {}): Option[] =>
  [...new Map(items.toReversed().map((x) => [x.item, x])).values()].toReversed().map(({ id, item }) => ({
    id: `remove:${id}`,
    action: 'removeItem',
    label: `Remove the ${item}`,
    subject: { type: 'item', id, item },
    from: { at: 'items', seat },
    ...more,
  }));

/** A track has more items than spaces, so one of them goes (Law 14.2.4.1). */
export const overflow: FrameHandler = {
  enter(c, f) {
    const { seat, track } = f.data as { seat: Seat; track: Track };
    const items = hoardOf(c, seat, track);
    if (items.length <= TRACK_LENGTH) return c.pop();
    c.ask({
      seat,
      kind: 'hundreds.overflow',
      lawRef: '14.2.4.1',
      prompt: `Your ${track === 'command' ? 'Command' : 'Prowess'} track is full. Remove one of its items for good, for a point.`,
      options: giveUpOptions(items, seat, { points: 1 }),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.subject?.type !== 'item') throw new Error(`${o.id} is no item`);
    giveUp(c, seat, o.subject);
    score(c, [{ seat, points: 1, reason: 'a full Hoard track' }]);
  },
};

type Crafted = { seat: Seat; item: ItemPiece; points: number };
/** Law 14.2.3. */
export const contempt = (c: Ctx, { seat }: Self, { id, item }: ItemPiece, points: number) =>
  c.push('hundreds.trade', 'ask', { seat, item: { id, item }, points } satisfies Crafted);
export const trade: FrameHandler = {
  enter(c, f) {
    const { seat, item, points } = f.data as Crafted;
    const subject = { type: 'item', id: item.id, item: item.item } as const;
    c.ask({
      seat,
      kind: 'hundreds.trade',
      lawRef: '14.2.3',
      prompt: `Keep the ${item.item} for your Hoard, or remove the item for good to score its points?`,
      options: [
        {
          id: 'keep',
          action: 'keepItem',
          label: `Keep the ${item.item}`,
          subject,
          to: { at: 'items', seat },
        },
        {
          id: 'score',
          action: 'scoreItem',
          label: `Remove the ${item.item} for ${points === 1 ? 'a point' : `${points} points`}`,
          subject,
          points,
        },
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    const { item, points } = f.data as Crafted;
    c.pop();
    if (o.action === 'keepItem') return gain(c, seat, item, { zone: 'supply' });
    c.emit({ type: 'itemMoved', item: { ...item }, from: { zone: 'supply' }, to: { zone: 'box' } });
    score(c, [{ seat, points, reason: 'crafting an item' }]);
  },
};
