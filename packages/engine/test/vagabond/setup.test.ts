import { describe, expect, test } from 'vitest';
import { quests } from '../../src/content/quests.ts';
import { seedRng } from '../../src/core/rng.ts';
import { factions } from '../../src/factions/index.ts';
import { CHARACTERS } from '../../src/factions/vagabond/board.ts';
import type { FactionId } from '../../src/index.ts';
import { reseed } from '../../src/reseed.ts';
import { startOfGame } from '../../src/rules/turn.ts';
import { revealsNothing } from '../../src/view.ts';
import { Scene } from '../scene.ts';
import { itemsOf, summaryOf } from './table.ts';

const setup = (order: FactionId[] = ['vagabond', 'marquise'], seed = 1) =>
  new Scene(order, (s) => {
    s.rng = seedRng([seed, 2, 3, 4]);
    s.stack = [
      { id: 0, kind: 'turn', step: 'begin', data: startOfGame },
      { id: 1, kind: 'setup', step: 'next', data: 0 },
    ];
    s.nextFrameId = 2;
  });
const alone = (character = 'thief', seed?: number) => setup(['vagabond', 'orange'], seed).answer(character);

describe('law 9.3: setup', () => {
  test('law 5.1.7: the Vagabond sets up after the others, and owns a pawn only', () => {
    expect(setup().asked).toEqual(['1 marquise.keep']);
    expect(factions.find((f) => f.id === 'vagabond')).toMatchObject({
      setupOrder: 'D',
      pieces: { pawn: { kind: 'pawn', count: 1 } },
    });
  });
  test('law 9.3.1: they choose one of the characters', () => {
    const s = setup(['vagabond', 'orange']);
    expect(s.asked).toEqual(['0 vagabond.character']);
    expect(s.options()).toEqual(Object.keys(CHARACTERS));
    expect(summaryOf(s).character).toBeNull();
    expect(summaryOf(s.answer('tinker')).character).toBe('tinker');
  });
  test('law 9.3.2: the pawn starts in any forest', () => {
    const s = alone();
    expect(s.asked).toEqual(['0 vagabond.forest']);
    expect(s.options()).toEqual(['forest:north', 'forest:north-east', 'forest:west', 'forest:south']);
    expect(s.answer('forest:west').state.pawns).toEqual({ 0: { at: 'forest', forest: 'west' } });
  });
  test('law 9.3.3: three quests lie open, and nobody knows the order of the other twelve', () => {
    const s = alone().answer('forest:west');
    const { open, done } = summaryOf(s).quests;
    expect([open.length, new Set(open).size, done]).toEqual([3, 3, []]);
    const deck = s.state.seats[0]?.piles.questDeck ?? [];
    expect([...open, ...deck].toSorted()).toEqual(quests.map((q) => q.id).toSorted());
    for (const viewer of [null, 0, 1]) {
      expect(s.view(viewer).seats[0]?.piles.questDeck).toEqual({ count: 12, cards: null });
      for (const quest of deck) expect(s.sentTo(viewer)).not.toContain(quest);
    }
  });
  test('law 9.3.4: one hidden item under each ruin, which nobody can see', () => {
    const s = alone().answer('forest:west');
    const under = Object.values(s.state.board).flatMap((c) => (c.ruin ? [c.ruin.items] : []));
    expect(under.map((items) => items.length)).toEqual([1, 1, 1]);
    for (const viewer of [null, 0, 1]) expect(s.sentTo(viewer)).not.toMatch(/ruin-/);
    expect(revealsNothing(s.state, 0, s.events)).toBe(false);
    // An undo that crosses a barrier shuffles them again.
    const orders = new Set(
      Array.from({ length: 20 }, (_, i) => {
        const copy = structuredClone(s.state);
        reseed(copy, s.g.rules, [i, 1, 1, 1]);
        return JSON.stringify(Object.values(copy.board).map((c) => c.ruin));
      }),
    );
    expect(orders.size).toBeGreaterThan(1);
  });
  test('law 9.3.3 and 9.3.4: quests and ruins differ from game to game', () => {
    const games = Array.from({ length: 12 }, (_, seed) => alone('thief', seed).answer('forest:west'));
    const under = games.map((s) => Object.values(s.state.board).map((c) => c.ruin?.items[0]?.item));
    expect(new Set(under.map(String)).size).toBeGreaterThan(3);
    expect(new Set(games.map((s) => String(summaryOf(s).quests.open))).size).toBeGreaterThan(3);
  });
  test('law 9.3.5: starting items lie face up', () => {
    const items = (character: string) => itemsOf(alone(character).answer('forest:west'));
    expect(items('thief')).toEqual(['start-boot', 'start-torch', 'start-tea', 'start-sword']);
    expect(items('tinker')).toEqual(['start-boot', 'start-torch', 'start-bag', 'start-hammer']);
    expect(items('ranger')).toEqual(['start-boot', 'start-torch', 'start-crossbow', 'start-sword']);
    expect(summaryOf(alone('tinker').answer('forest:west')).itemLimit).toBe(8);
  });
  test('law 9.3.6: everybody else is indifferent', () => {
    const s = setup(['orange', 'vagabond', 'blue']);
    const indifferent = { status: 'indifferent', aided: 0, needed: 1 };
    expect(summaryOf(s, 1).relationships).toEqual({ 0: indifferent, 2: indifferent });
  });
  test('they hold their three cards, and the first turn begins', () => {
    const s = alone().answer('forest:west');
    expect(s.asked).toEqual(['0 vagabond.slip']);
    expect(s.state.seats[0]?.home).toBeNull();
  });
});

test('law 26: every character starts with the items on their card', () => {
  for (const [character, { items }] of Object.entries(CHARACTERS)) {
    const held = alone(character).answer('forest:west').state.seats[0]?.items ?? [];
    expect(held.map((i) => i.item).slice(0, items.length)).toEqual(items);
    expect(new Set(held.map((i) => i.id)).size).toBe(held.length);
  }
});
