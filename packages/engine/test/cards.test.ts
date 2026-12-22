import { describe, expect, test } from 'vitest';
import { baseDeck, itemSupply } from '../src/content/baseDeck.ts';
import { quests } from '../src/content/quests.ts';
import type { Item } from '../src/index.ts';

const tally = <T extends string>(values: T[]) =>
  Object.fromEntries([...new Set(values)].map((v) => [v, values.filter((x) => x === v).length]));

describe('the base deck', () => {
  test('has 54 cards', () => {
    expect(baseDeck).toHaveLength(54);
    expect(tally(baseDeck.map((c) => c.suit))).toEqual({ bird: 14, fox: 14, rabbit: 13, mouse: 13 });
    expect(tally(baseDeck.map((c) => c.kind))).toEqual({ ambush: 5, dominance: 4, item: 20, effect: 25 });
  });
  test('law 2.1.2: has five ambush cards, two of them birds', () => {
    const suits = baseDeck.filter((c) => c.kind === 'ambush').map((c) => c.suit);
    expect(tally(suits)).toEqual({ bird: 2, fox: 1, rabbit: 1, mouse: 1 });
  });
  test('law 2.1.3: has one dominance card of each suit', () => {
    const suits = baseDeck.filter((c) => c.kind === 'dominance').map((c) => c.suit);
    expect(tally(suits)).toEqual({ bird: 1, fox: 1, rabbit: 1, mouse: 1 });
  });
  test('ids are unique, and none is part of another, so that a leaked card can be found in a message', () => {
    const ids = baseDeck.map((c) => c.id);
    expect(new Set(ids).size).toBe(54);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z]+(-[a-z]+)*-(fox|rabbit|mouse|bird)-\d$/);
      expect(ids.filter((other) => other.includes(id))).toEqual([id]);
    }
  });
  test('copies of one effect are the same in everything but their id', () => {
    const effects = baseDeck.filter((c) => c.kind === 'effect');
    for (const [effect, same] of Map.groupBy(effects, (c) => c.effect)) {
      expect(effect).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(new Set(same.map((c) => JSON.stringify({ ...c, id: '' }))).size, effect).toBe(1);
    }
  });
  test('law 4.1.2: only the favors have an effect that is over at once', () => {
    const once = baseDeck.flatMap((c) => (c.kind === 'effect' && !c.lasting ? [c.effect] : []));
    expect(once).toEqual(['favor-of-the-foxes', 'favor-of-the-rabbits', 'favor-of-the-mice']);
  });
  test('every card says what it does, in plain text', () => {
    for (const c of baseDeck) {
      expect(c.name).toMatch(/^[A-Z][A-Za-z '!-]+$/);
      if (c.kind === 'item') expect(c.text).toBe('');
      else expect(c.text).toMatch(/^[A-Z][a-zA-Z ,.']+\.$/);
      if (c.kind === 'item') expect(c.points).toBeGreaterThan(0);
      if ('cost' in c) expect(c.cost.length).toBeGreaterThan(0);
    }
  });
  test('law 5.1.5: every item in the supply can be crafted, and no card gives anything else', () => {
    const cards = tally(baseDeck.flatMap((c) => (c.kind === 'item' ? [c.item] : [])));
    expect(itemSupply).toEqual({ boot: 2, bag: 2, crossbow: 1, hammer: 1, sword: 2, tea: 2, coins: 2 });
    expect(Object.keys(cards).toSorted()).toEqual(Object.keys(itemSupply).toSorted());
    for (const [item, n] of Object.entries(itemSupply)) expect(cards[item], item).toBeGreaterThanOrEqual(n);
  });
});

test('there are 15 quests, five of each suit', () => {
  expect(new Set(quests.map((q) => q.id)).size).toBe(15);
  expect(tally(quests.map((q) => q.suit))).toEqual({ fox: 5, rabbit: 5, mouse: 5 });
  const items: Item[] = ['boot', 'bag', 'crossbow', 'hammer', 'sword', 'tea', 'coins', 'torch'];
  for (const q of quests) for (const item of q.items) expect(items).toContain(item);
});
