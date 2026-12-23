import { describe, expect, test } from 'vitest';
import type { GameState } from '../../src/index.ts';
import { craftFor, deal, put } from '../scene.ts';
import { eyrieIn, leave, roosts, summaryOf, warriors } from './table.ts';

const COLUMNS = ['recruit', 'move', 'battle', 'build'];
const nested = (s: GameState) => put(s, 0, 'roost', 'a1');

describe('Emergency Orders', () => {
  test('law 7.4.1: with an empty hand they draw one card, which then has to be added', () => {
    const s = eyrieIn('birdsong', nested);
    expect(s.state.hands[0]).toHaveLength(1);
    const [card] = s.state.hands[0] ?? [];
    expect(s.asked).toEqual(['0 eyrie.add']);
    expect(s.options()).toEqual(COLUMNS.map((x) => `add:${x}:${card}`));
  });
  test('law 7.4.1: with a card in hand they draw nothing', () => {
    const s = eyrieIn('birdsong', (x) => {
      nested(x);
      deal(x, 0, 'make-tea-1');
    });
    expect(s.state.hands[0]).toEqual(['make-tea-1']);
  });
  test('law 7.4.1: without any card to draw, the turn goes on', () => {
    const s = eyrieIn('birdsong', (x) => {
      nested(x);
      x.deck = [];
    });
    expect(s.asked).toEqual(['0 eyrie.decree']);
  });
  test('law 1.4.1: an effect that brings a card can come first, or in between', () => {
    const start = () =>
      eyrieIn('birdsong', (x) => {
        nested(x);
        craftFor(x, 0, 'robbery-1');
        deal(x, 1, 'make-tea-1');
      });
    const first = start();
    expect(first.asked).toEqual(['0 turn.effect']);
    first.answer('use:robbery-1:1');
    expect(first.state.hands[0]).toEqual(['make-tea-1']);
    const later = start().answer('continue');
    expect(later.state.hands[0]).toHaveLength(1);
    later.answer('use:robbery-1:1');
    expect(later.state.hands[0]).toHaveLength(2);
    expect(later.asked).toEqual(['0 eyrie.add']);
  });
});

describe('adding to the Decree', () => {
  const holding = (...cards: string[]) =>
    eyrieIn('birdsong', (x) => {
      nested(x);
      deal(x, 0, ...cards);
    });
  test('law 7.4.2: any card to any column, and at least one', () => {
    const s = holding('make-tea-1', 'armorers-1', 'ambush-fox-0');
    expect(s.options()).toEqual(
      COLUMNS.flatMap((x) => ['make-tea-1', 'armorers-1', 'ambush-fox-0'].map((card) => `add:${x}:${card}`)),
    );
    expect(s.decision().options[0]).toMatchObject({
      subject: { type: 'card', card: 'make-tea-1' },
      from: { at: 'hand', seat: 0 },
      to: { at: 'pile', seat: 0, pile: 'recruit' },
    });
  });
  test('law 7.4.2: one or two, also to the same column, and no third', () => {
    const start = () => holding('make-tea-1', 'make-tea-2', 'make-tea-3').answer('add:build:make-tea-2');
    const one = start();
    expect(one.options()).toContain('done');
    one.answer('done');
    expect(one.asked).toEqual(['0 eyrie.craft']);
    expect(one.state.seats[0]?.piles.build).toEqual(['make-tea-2']);
    const two = start().answer('add:build:make-tea-1');
    expect(two.asked).toEqual(['0 eyrie.craft']);
    expect(summaryOf(two).decree.build).toEqual([
      { card: 'make-tea-2', suit: 'rabbit', done: false, stuck: true },
      { card: 'make-tea-1', suit: 'mouse', done: false, stuck: true },
    ]);
  });
  test('says what could not be carried out as things stand', () => {
    // A roost and three warriors in fox clearing a1, and nobody to fight.
    const s = eyrieIn('birdsong', (x) => {
      nested(x);
      put(x, 0, 'warrior', 'a1', 3);
      deal(x, 0, 'ambush-fox-0', 'make-tea-1');
    });
    const obstacle = (column: string, card: string) =>
      s.decision().options.find((o) => o.id === `add:${column}:${card}`)?.obstacle;
    expect(COLUMNS.map((column) => obstacle(column, 'ambush-fox-0'))).toEqual([
      undefined,
      undefined,
      'You have no warriors in a fox clearing with an enemy.',
      'There is a roost in every matching clearing you rule.',
    ]);
    expect(obstacle('recruit', 'make-tea-1')).toBe('You have no roost in a mouse clearing.');
    s.answer('add:recruit:make-tea-1');
    expect(summaryOf(s, 1).decree.recruit.map((o) => o.stuck)).toEqual([false, true]);
  });
  test('law 7.4.2: only one of them may be a bird card', () => {
    const birdFirst = holding('make-tea-1', 'armorers-1', 'sappers-1').answer('add:move:armorers-1');
    expect(birdFirst.options()).toEqual([...COLUMNS.map((x) => `add:${x}:make-tea-1`), 'done']);
    const birdSecond = holding('make-tea-1', 'armorers-1').answer('add:move:make-tea-1');
    expect(birdSecond.options()).toContain('add:move:armorers-1');
  });
  test('law 7.4.2: with one card, there is no second question', () => {
    expect(holding('make-tea-1').answer('add:move:make-tea-1').asked).toEqual(['0 eyrie.decree']);
  });
  test('others can’t tell that only bird cards are left', () => {
    const sentAfter = (card: string) => {
      const s = holding('armorers-1', card).answer('add:move:armorers-1');
      expect(s.asked).toEqual(['0 eyrie.add']);
      return [s.sentTo(null), s.sentTo(1)];
    };
    expect(sentAfter('sappers-1')).toEqual(sentAfter('make-tea-1'));
  });
});

describe('a new roost', () => {
  const add = (arrange: (s: GameState) => void, factions = ['eyrie', 'mice']) =>
    eyrieIn(
      'birdsong',
      (x) => {
        deal(x, 0, 'make-tea-1');
        arrange(x);
      },
      factions,
    ).answer('add:recruit:make-tea-1');

  test('law 7.4.3: only without roosts on the map', () => {
    expect(add(nested).find('piecesPlaced')).toEqual([]);
  });
  test('law 7.4.3: a choice among the clearings with the fewest warriors, whoever’s they are', () => {
    const s = add((x) => {
      put(x, 0, 'warrior', 'a1');
      for (const at of ['b1', 'c1', 'a2', 'b2', 'c3']) put(x, 1, 'warrior', at);
      put(x, 1, 'sympathy', 'c2');
    });
    expect(s.asked).toEqual(['0 eyrie.roost']);
    expect(s.options()).toEqual(['roost:c2', 'roost:a3', 'roost:b3']);
    s.answer('roost:c2');
    expect(roosts(s)).toEqual(['c2']);
    expect(warriors(s, 'c2')).toBe(3);
  });
  test('law 7.4.3: where nothing fits doesn’t count, even with the fewest warriors', () => {
    const s = add(
      (x) => {
        // a1 is full, c1 has the keep, and the rest is crowded, c3 the least.
        put(x, 1, 'workshop', 'a1', 2);
        put(x, 1, 'keep', 'c1');
        for (const at of ['b1', 'a2', 'b2', 'c2', 'a3', 'b3']) put(x, 1, 'warrior', at, 2);
        put(x, 1, 'warrior', 'c3');
      },
      ['eyrie', 'cats'],
    );
    expect(roosts(s)).toEqual(['c3']); // no choice, so no question
    expect(warriors(s, 'c3')).toBe(3);
  });
  test('law 1.5.4: fewer than three warriors left all come', () => {
    const s = add((x) => leave(x, 'warrior', 2));
    s.answer('roost:a1');
    expect(warriors(s, 'a1')).toBe(2);
    expect(roosts(s)).toEqual(['a1']);
  });
  test('law 7.4.3: nothing happens if there is no place for it', () => {
    const s = add((x) => {
      for (const c of Object.values(x.board)) {
        c.buildings.push({ seat: 1, name: 'base' }, { seat: 1, name: 'base' }, { seat: 1, name: 'base' });
      }
    });
    expect(roosts(s)).toEqual([]);
    expect(warriors(s, 'a1')).toBe(0);
    expect(s.asked).toEqual(['0 eyrie.decree']);
  });
});
