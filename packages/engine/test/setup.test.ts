import { expect, test } from 'vitest';
import { crowdIn, mapFor, reachCheck, rules, STANDARD, setUp, TOY_FACTIONS } from '../src/index.ts';

test.each([
  [['marquise', 'eyrie'], 17, 17, true],
  [['eyrie', 'vagabond'], 12, 17, false],
  [['marquise', 'vagabond', 'alliance'], 18, 18, true],
  [['eyrie', 'vagabond', 'alliance'], 15, 18, false],
  [['marquise', 'eyrie', 'vagabond', 'alliance'], 25, 21, true],
  [['marquise', 'eyrie', 'cult'], 19, 18, true],
  [['eyrie', 'vagabond', 'alliance', 'cult'], 17, 21, false],
  [['marquise', 'eyrie', 'vagabond', 'alliance', 'riverfolk'], 30, 25, true],
  [['eyrie', 'vagabond', 'alliance', 'riverfolk', 'corvid', 'cult'], 25, 28, false],
  [['marquise'], 10, 0, true],
])('law 5.2.1: %s have a reach of %i, and need %i', (factions, total, needed, enough) => {
  expect(reachCheck(factions)).toEqual({ total, needed, enough });
});

test('a game goes to 30 points, and each faction is played once', () => {
  const [one, two] = TOY_FACTIONS as [string, string];
  expect(setUp([one, two], [1, 2, 3, 4]).setup.targetScore).toBe(30);
  expect(() => setUp([one, one], [1, 2, 3, 4])).toThrow('same faction');
  expect(() => setUp([one], [1, 2, 3, 4])).toThrow('2 to 6');
});

test('law 5: at most four factions that start in corners', () => {
  const four = ['marquise', 'eyrie', 'duchy', 'cult'];
  expect(crowdIn([...four, 'alliance', 'corvid'])).toBeNull();
  expect(crowdIn([...four, 'council'])).toEqual([...four, 'council']);
  expect(() => setUp([...four, 'council'], [1, 2, 3, 4])).toThrow('Law 5');
  expect(Object.values(rules.factions).filter((f) => f.startsInCorner && !f.automaton)).toHaveLength(7);
});

test('law 25.5.1.2: with five players nothing is flooded in the Marsh, and landmarks lie there', () => {
  const places = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) {
    const s = setUp(['marquise', 'eyrie', 'vagabond', 'alliance', 'corvid'], [seed, 2, 3, 4], {
      ...STANDARD,
      map: 'marsh',
    });
    const map = mapFor('marsh', s.terrain);
    expect(map.clearings).toHaveLength(15);
    expect(map.paths).toHaveLength(21);
    expect(map.landmarks?.map((x) => x.id).toSorted()).toEqual(['foxburrow', 'mousehold', 'rabbittown']);
    for (const suit of ['fox', 'mouse', 'rabbit'])
      expect(map.clearings.filter((c) => c.suit === suit)).toHaveLength(5);
    expect(map.clearings.flatMap((c) => (c.ruin ? c.id : []))).toEqual(['c6', 'c7', 'c9', 'c10']);
    places.add(String(map.landmarks?.map((x) => x.at)));
  }
  expect(places.size).toBe(8);
});
