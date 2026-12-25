import { describe, expect, test } from 'vitest';
import { STANDARD, setUp, startSession } from '../../src/index.ts';
import { loadDice } from '../scene.ts';
import { acts, phase, type Situation, setScore } from './table.ts';

const BOT = 'clockwork-eyrie';
const eyrie = (name: 'birdsong' | 'daylight' | 'evening', x: Omit<Situation, 'bot'>) =>
  phase(name, { bot: BOT, others: ['marquise'], ...x });
/** Cards in the columns of the Decree, besides the Loyal Viziers. */
const decree =
  (columns: Record<string, string[]>, viziers = 0): NonNullable<Situation['also']> =>
  (s) => {
    const bot = s.seats[0];
    if (!bot) return;
    bot.own = { viziers };
    for (const [column, cards] of Object.entries(columns)) bot.piles[column] = cards;
    const gone = Object.values(columns).flat();
    s.deck = s.deck.filter((x) => !gone.includes(x));
    loadDice(s, 0, 0);
  };
const [FOX, FOX2] = ['tax-collector-fox-1', 'tax-collector-fox-2'];
function setup(level: 'easy' | 'default' | 'challenging' | 'nightmare') {
  const clockwork = { [BOT]: { level, traits: [] } };
  const start = setUp([BOT, 'alliance'], [1, 2, 3, 4], { ...STANDARD, clockwork });
  const [bot] = startSession(start).state.seats;
  return [bot?.own, bot?.piles.bird];
}

describe('rootbotics 5: Electric Eyrie', () => {
  test('5.3.3: two Loyal Viziers, the easy one has one, and the hard ones an ambush too', () => {
    expect(setup('easy')).toEqual([{ viziers: 1 }, []]);
    expect(setup('default')).toEqual([{ viziers: 2 }, []]);
    expect(setup('challenging')).toEqual([{ viziers: 2 }, [expect.stringContaining('ambush-bird')]]);
    expect(setup('nightmare')).toEqual([{ viziers: 2 }, [expect.stringContaining('ambush-bird')]]);
  });
  test('5.4: the order card joins its column, and a roost comes back with four warriors', () => {
    const s = eyrie('birdsong', { deck: [FOX] });
    expect(acts(s)).toEqual(['reveal', 'place:roost:c1']);
    expect(s.state.seats[0]?.piles).toMatchObject({ fox: [FOX], orders: [] });
    expect(s.state.board.c1).toMatchObject({ warriors: { 0: 4 }, buildings: [{ name: 'roost' }] });
  });
  test('5.5.1: recruits where the most enemies are, leaves a warrior for each card, and builds', () => {
    const s = eyrie('daylight', {
      pieces: [{ roost: { c1: 1, c8: 1 }, warrior: { c1: 1, c8: 3 } }, { warrior: { c8: 1 } }],
      also: decree({ fox: [FOX, FOX2] }),
    });
    expect(s.options()).toEqual(['place:fox']);
    s.answer('place:fox');
    expect(s.state.board.c8?.warriors[0]).toBe(5);
    s.answer('move:fox');
    expect(s.state.board.c8?.warriors[0]).toBe(2);
    const done = acts(s);
    expect(done).toEqual(['battle:fox', expect.stringMatching(/^place:roost:/)]);
  });
  test('5.7: without a place for a roost a point goes for every bird, and only the Viziers stay', () => {
    const s = eyrie('daylight', {
      also: (x) => {
        decree({ fox: [FOX], bird: ['armorers-bird-1'] }, 2)(x);
        setScore(x, 0, 10);
      },
    });
    expect(acts(s)).toEqual(['turmoil']);
    expect(s.state.seats[0]).toMatchObject({ score: 7, own: { viziers: 2 }, piles: { fox: [], bird: [] } });
    expect(s.state.discard).toEqual([FOX, 'armorers-bird-1']);
  });
  test('Nobility: no warrior to place is turmoil too, and it scores', () => {
    const s = eyrie('daylight', {
      pieces: [{ warrior: { c2: 1 } }],
      choice: { traits: ['nobility'] },
      also: decree({}, 2),
    });
    expect(acts(s)).toEqual(['turmoil:bird']);
    expect(s.state.seats[0]?.score).toBe(2);
  });
  test('5.5.1.III: an extra hit for the longest column, and when tied only with Focused', () => {
    const lost = (columns: Record<string, string[]>, traits: string[] = []) => {
      const s = eyrie('daylight', {
        pieces: [{ warrior: { c1: 2 } }, { warrior: { c1: 3 } }],
        choice: { traits },
        also: decree(columns),
      });
      // It rules nothing, so it can only battle.
      expect(s.options()).toEqual(['battle:fox']);
      s.answer('battle:fox');
      return 3 - (s.state.board.c1?.warriors[1] ?? 0);
    };
    const tied = { fox: [FOX], mouse: ['scouting-party-mouse-1'] };
    expect(lost({ fox: [FOX] })).toBe(1);
    expect(lost(tied)).toBe(0);
    expect(lost(tied, ['focused'])).toBe(1);
  });
  test('Relentless, Swoop and War Tax', () => {
    const s = eyrie('daylight', {
      pieces: [{ warrior: { c1: 1 } }, { sawmill: { c1: 1 }, wood: { c1: 2 } }],
      choice: { traits: ['relentless', 'swoop', 'war-tax'] },
      also: (x) => {
        decree({})(x);
        setScore(x, 1, 5);
      },
    });
    expect(acts(s)).toEqual(['relentless', 'place:roost:c1', 'place:warrior:c3']);
    expect(s.state.seats.map((x) => x.score)).toEqual([3, 2]);
    expect(s.state.board.c3?.warriors[0]).toBe(2);
  });
  test('5.6: scores for its roosts', () => {
    const s = eyrie('evening', { pieces: [{ roost: { c1: 1, c3: 1, c5: 1 } }] });
    expect(s.state.seats[0]?.score).toBe(2);
  });
});
