import { expect, test } from 'vitest';
import { createRules } from '../src/core/registry.ts';
import { redactEvent, viewFor } from '../src/index.ts';
import { reseed } from '../src/reseed.ts';
import { sharedFrames } from '../src/rules/index.ts';
import { revealsNothing } from '../src/view.ts';
import { pull, Scene } from './scene.ts';
import { cats } from './stubs/cats.ts';
import { stubRules } from './stubs/index.ts';

const table = () =>
  new Scene(['mice', 'rogue', 'birds'], (x) => {
    x.seats[0]?.piles.supporters?.push(...pull(x, ['make-tea-1']));
    x.seats[1]?.piles.questDeck?.push('quest-1', 'quest-2', 'quest-3', 'quest-4');
    x.seats[2]?.piles.decree?.push(...pull(x, ['make-tea-2']));
    const ruin = x.board.b2?.ruin;
    if (ruin) ruin.items.push({ id: 'ruin-bag', item: 'bag' });
  });

test('law 8.2.3 and 1.2.2: each pile shows its cards to the right players, and its size to all', () => {
  const s = table();
  const cards = (viewer: number | null, seat: number, pile: string) =>
    s.view(viewer).seats[seat]?.piles[pile];
  expect(cards(0, 0, 'supporters')).toEqual({ count: 1, cards: ['make-tea-1'] });
  expect(cards(1, 0, 'supporters')).toEqual({ count: 1, cards: null });
  expect(cards(null, 2, 'decree')).toEqual({ count: 1, cards: ['make-tea-2'] });
  expect(cards(1, 1, 'questDeck')).toEqual({ count: 4, cards: null });
});
test('law 9.3.4: nobody sees what is under a ruin', () => {
  const s = table();
  for (const viewer of [null, 0, 1, 2]) expect(s.sentTo(viewer)).not.toContain('ruin-bag');
  expect(s.view(1).clearings.find((c) => c.id === 'b2')?.ruin).toBe(true);
});
test('a faction decides who sees its own events and extras', () => {
  const s = table();
  const e = { type: 'faction' as const, seat: 0, event: { type: 'omenSeen', card: 'make-tea-1' } };
  const sent = (viewer: number | null) => JSON.stringify(redactEvent(s.state, e, viewer, stubRules));
  expect([0, 1, null].map((v) => sent(v).includes('make-tea-1'))).toEqual([true, false, false]);
  expect(viewFor(s.state, 0, stubRules).own).toEqual({ omen: null });
  expect(viewFor(s.state, 1, stubRules).own).toBeNull();
  const odd = { type: 'faction' as const, seat: 0, event: { type: 'unheardOf' } };
  expect(() => redactEvent(s.state, odd, null, stubRules)).toThrow('no visibility rule');
});
test('a pile that no faction has classified is refused, not sent', () => {
  const s = table();
  const mice = s.state.seats[0];
  if (mice) mice.piles.mystery = ['make-tea-3'];
  expect(() => s.view(1)).toThrow('no visibility');
});
test('undo shuffles again what nobody could know, and nothing else', () => {
  const s = table();
  const { deck, seats } = structuredClone(s.state);
  reseed(s.state, stubRules, [9, 9, 9, 9]);
  expect(s.state.deck).not.toEqual(deck);
  expect(s.state.deck.toSorted()).toEqual(deck.toSorted());
  expect(s.state.seats[1]?.piles.questDeck).not.toEqual(seats[1]?.piles.questDeck);
  expect(s.state.seats[1]?.piles.questDeck?.toSorted()).toEqual(seats[1]?.piles.questDeck);
  expect(s.state.seats[0]).toEqual(seats[0]);
});
test('what somebody has learned cannot simply be undone', () => {
  const { state } = table();
  const move = (from: object, to: object, by = 0) =>
    revealsNothing(state, by, [{ type: 'cardMoved', card: 'make-tea-3', from, to } as never], stubRules);
  const [hand, theirs] = [
    { zone: 'hand', seat: 0 },
    { zone: 'hand', seat: 1 },
  ];
  expect(move(hand, { zone: 'discard' })).toBe(true);
  expect(move(hand, { zone: 'pile', seat: 0, pile: 'supporters' })).toBe(true);
  expect(move(hand, theirs)).toBe(false);
  // Somebody else's card, turned up by what you did.
  expect(move(hand, { zone: 'discard' }, 1)).toBe(false);
  expect(move({ zone: 'pile', seat: 0, pile: 'supporters' }, { zone: 'discard' })).toBe(true);
  expect(move({ zone: 'pile', seat: 0, pile: 'supporters' }, { zone: 'discard' }, 1)).toBe(false);
  expect(move({ zone: 'pile', seat: 2, pile: 'decree' }, { zone: 'discard' }, 1)).toBe(true);
  expect(move({ zone: 'deck' }, hand)).toBe(false);
  expect(move({ zone: 'pile', seat: 1, pile: 'questDeck' }, theirs)).toBe(false);
  expect(revealsNothing(state, 0, [{ type: 'handShown', seat: 0, to: 1, cards: [] }], stubRules)).toBe(false);
});
test('two modules cannot take the same name', () => {
  expect(() => createRules(sharedFrames, [cats, cats], [])).toThrow();
  const thief = { ...cats, id: 'thief', frames: { battle: { enter: () => {} } } };
  expect(() => createRules(sharedFrames, [cats, thief], [])).toThrow();
});
