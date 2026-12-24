import { expect, test } from 'vitest';
import { reachCheck, setUp, TOY_FACTIONS } from '../src/index.ts';

test.each([
  [['marquise', 'eyrie'], 17, 17, true],
  [['eyrie', 'vagabond'], 12, 17, false],
  [['marquise', 'vagabond', 'alliance'], 18, 18, true],
  [['eyrie', 'vagabond', 'alliance'], 15, 18, false],
  [['marquise', 'eyrie', 'vagabond', 'alliance'], 25, 21, true],
  [['marquise', 'eyrie', 'cult'], 19, 18, true],
  [['eyrie', 'vagabond', 'alliance', 'cult'], 17, 21, false],
  [['marquise'], 10, 0, true],
])('law 5.2.1: %s have a reach of %i, and need %i', (factions, total, needed, enough) => {
  expect(reachCheck(factions)).toEqual({ total, needed, enough });
});

test('a game goes to 30 points, and each faction is played once', () => {
  const [one, two] = TOY_FACTIONS as [string, string];
  expect(setUp([one, two], [1, 2, 3, 4]).setup.targetScore).toBe(30);
  expect(() => setUp([one, one], [1, 2, 3, 4])).toThrow('same faction');
  expect(() => setUp([one], [1, 2, 3, 4])).toThrow('2 to 4');
});
