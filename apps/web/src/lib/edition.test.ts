import { expect, test } from 'vitest';
import { newGame, roomFor } from '../test/fixtures.ts';
import { lostWithBoxes } from './edition.ts';

const room = { ...roomFor(newGame(2), 0), status: 'lobby' as const, view: null };
const [me, other] = room.players;
if (!me || !other) throw new Error('two players');
const table = (boxes: string[] | null, faction: string | null, map = 'autumn') => ({
  ...room,
  boxes,
  map,
  players: [{ ...me, faction }, other],
});

test('whoever loses a faction or the map with a box is told', () => {
  const both = table(['underworld'], 'corvid', 'lake');
  expect(lostWithBoxes(both, table([], null))).toBe(
    'Underworld was taken out, and the Corvid Conspiracy and the Lake map with it. Choose another faction. The map is now Autumn.',
  );
  expect(lostWithBoxes(table(null, 'cult', 'gorge'), table([], null))).toMatch(
    /^Riverfolk and Homeland were/,
  );
  expect(lostWithBoxes(table(['underworld'], 'eyrie', 'lake'), table([], 'eyrie'))).toBe(
    'Underworld was taken out, and the Lake map with it. The map is now Autumn.',
  );
});

test('nothing is said when nothing is lost', () => {
  expect(lostWithBoxes(table(['underworld'], 'eyrie'), table([], 'eyrie'))).toBeNull();
  expect(lostWithBoxes(table(['underworld'], 'duchy'), table(['underworld'], null))).toBeNull();
  expect(lostWithBoxes(table(['underworld'], 'duchy'), { ...table([], null), status: 'playing' })).toBeNull();
});
