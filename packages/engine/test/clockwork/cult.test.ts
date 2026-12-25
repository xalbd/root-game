import { describe, expect, test } from 'vitest';
import type { CardSuit, ClearingId } from '../../src/index.ts';
import { removePieces } from '../../src/rules/pieces.ts';
import { autumnWorld, loadDice, put, Scene } from '../scene.ts';
import { acts, phase, type Situation, setScore } from './table.ts';

const BOT = 'clockwork-cult';
const [FOX, RABBIT, MOUSE] = ['tax-collector-fox-1', 'command-warren-rabbit-1', 'mouse-in-a-sack-mouse-1'];
const [BIRD, BIRD_2] = ['armorers-bird-1', 'royal-claim-bird-1'];
type Lizards = Omit<Situation, 'bot'> & {
  /** The last one is on top. */
  souls?: string[];
  acolytes?: number;
  order?: CardSuit;
  space?: number;
};
const lizards = (
  name: 'birdsong' | 'daylight' | 'evening',
  { souls = [], acolytes = 0, order, space = 4, also, ...x }: Lizards,
) =>
  phase(name, {
    bot: BOT,
    ...x,
    also(s) {
      const own = s.seats[0];
      if (!own) return;
      own.own = { order: order ?? null, space, spited: false };
      own.boxed = acolytes;
      own.supply.warrior = (own.supply.warrior ?? 0) - acolytes;
      s.deck = s.deck.filter((card) => !souls.includes(card));
      own.piles.lostSouls = [...souls];
      also?.(s);
    },
  });
const ownOf = (s: Scene) => s.state.seats[0]?.own as { order: CardSuit; space: number } | undefined;
const boxed = (s: Scene) => s.state.seats[0]?.boxed;

describe('rootbotics 8: Logical Lizards', () => {
  test('8.4.1: the most common suit of the Lost Souls, or bird on a tie', () => {
    const order = (...souls: string[]) => ownOf(lizards('birdsong', { souls }))?.order;
    expect(order(FOX, RABBIT, 'root-tea-rabbit-1')).toBe('rabbit');
    expect(order(FOX, RABBIT)).toBe('bird');
    expect(order()).toBe('bird');
  });
  test('8.4.2: converts, passes over what it cannot do, and stops without acolytes', () => {
    const s = lizards('birdsong', {
      souls: [FOX],
      acolytes: 2,
      pieces: [{}, { warrior: { c1: 1, c6: 1 }, roost: { c6: 1 } }],
    });
    // The marker starts on the last space. Nobody can crusade with a single warrior.
    expect(acts(s)).toEqual(['convert:warrior:c6', 'convert:warrior:c1']);
    expect(ownOf(s)?.space).toBe(2);
    expect(boxed(s)).toBe(0);
    expect(s.state.board.c6?.warriors).toEqual({ 0: 1 });
  });
  test('8.4.2: an acolyte who can do nothing stays', () => {
    const s = lizards('birdsong', { souls: [FOX], acolytes: 1 });
    expect(acts(s)).toEqual([]);
    expect(boxed(s)).toBe(1);
  });
  test('8.4.2.II: one acolyte for a crusade in every clearing', () => {
    const s = lizards('birdsong', {
      souls: [FOX],
      acolytes: 1,
      space: 0,
      pieces: [{ warrior: { c1: 2, c6: 3, c8: 1 } }, { warrior: { c1: 1, c6: 1, c8: 1 } }],
      also: (state) => loadDice(state, 0, 0),
    });
    expect(acts(s).toSorted()).toEqual(['battle:c1', 'battle:c6']);
    expect(boxed(s)).toBe(0);
  });
  test('8.4.2.III: a building of whoever has the most points becomes a garden', () => {
    const s = lizards('birdsong', {
      souls: [FOX],
      acolytes: 1,
      space: 3,
      others: ['eyrie', 'marquise'],
      pieces: [{}, { roost: { c1: 1 } }, { sawmill: { c6: 1, c8: 1 }, warrior: { c6: 2 } }],
      also: (state) => setScore(state, 2, 5),
    });
    expect(acts(s)).toEqual(['sanctify:sawmill:c8']);
    expect(s.state.board.c8?.buildings).toMatchObject([{ name: 'garden-fox' }]);
    expect(s.state.seats[0]?.score).toBe(1);
  });
  test('8.5: a warrior and a garden for each card, and an acolyte for a bird', () => {
    const s = lizards('daylight', {
      souls: [MOUSE, BIRD, FOX],
      pieces: [{ warrior: { c2: 3, c10: 1 } }, { roost: { c10: 1 } }],
      order: 'fox',
    });
    const did = acts(s);
    expect(did.slice(0, 3)).toEqual([`ritual:${FOX}`, 'place:garden-fox:c10', `ritual:${BIRD}`]);
    expect(boxed(s)).toBe(1);
    expect(s.state.board.c2?.warriors[0]).toBe(2);
    // The bird is gone for good (8.5.2).
    expect(s.state.discard).toContain(BIRD);
    expect(s.state.seats[0]?.piles.revealed).toEqual([FOX, MOUSE]);
  });
  test('the difficulty sets how many, and Martyrs brings another acolyte', () => {
    const count = (level: 'easy' | 'default' | 'challenging') => {
      const s = lizards('daylight', {
        souls: [FOX, RABBIT, MOUSE, BIRD, BIRD_2, 'root-tea-rabbit-1'],
        choice: { level },
      });
      return acts(s).filter((x) => x.startsWith('ritual')).length;
    };
    expect([count('easy'), count('default'), count('challenging')]).toEqual([3, 4, 5]);
    const s = lizards('daylight', {
      souls: [BIRD],
      pieces: [{ warrior: { c2: 1 } }],
      choice: { traits: ['martyrs'] },
    });
    acts(s);
    expect(boxed(s)).toBe(2);
  });
  test('8.6: scores, clears the Lost Souls, puts the cards back with the first on top, and crafts', () => {
    const s = lizards('evening', {
      souls: [BIRD_2],
      order: 'mouse',
      pieces: [{ 'garden-mouse': { c3: 1, c5: 1, c7: 1 } }],
      deck: [MOUSE],
      also: (state) => {
        const own = state.seats[0];
        state.deck = state.deck.filter((x) => x !== FOX && x !== RABBIT);
        if (own) own.piles.revealed = [FOX, RABBIT];
      },
    });
    expect(acts(s)).toEqual(['reveal', 'craft']);
    expect(s.state.seats[0]?.piles.lostSouls).toEqual([RABBIT, FOX, MOUSE]);
    expect(s.state.discard).toContain(BIRD_2);
    // Two for the gardens, as in the example on page 17, and the item.
    expect(s.state.seats[0]?.score).toBe(3);
  });

  const attacked = (turn: number, piece: 'warrior' | 'garden-fox', at: ClearingId = 'c1') =>
    new Scene(
      [BOT, 'eyrie'],
      (s) => {
        s.turn.seat = turn;
        put(s, 0, piece, at, 1);
        s.deck = s.deck.filter((x) => x !== FOX && x !== BIRD);
        if (s.seats[0]) s.seats[0].piles.lostSouls = [BIRD, FOX];
      },
      (c) =>
        removePieces(c, 'effect', [
          { seat: 0, kind: piece === 'warrior' ? 'warrior' : 'building', name: piece, count: 1, at, by: 1 },
        ]),
      autumnWorld,
    );
  test('8.2.2: a lost warrior becomes an acolyte, but not in their own turn', () => {
    expect(boxed(attacked(1, 'warrior'))).toBe(1);
    expect(boxed(attacked(0, 'warrior'))).toBe(0);
  });
  test('8.2.3: a lost garden costs the top card of the Lost Souls', () => {
    const s = attacked(1, 'garden-fox');
    expect(s.state.seats[0]?.piles.lostSouls).toEqual([BIRD]);
    expect(s.state.discard).toEqual([FOX]);
  });
});
