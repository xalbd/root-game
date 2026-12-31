import { expect, test } from 'vitest';
import { begin } from '../src/core/runtime.ts';
import { type GameState, rules, type Seat, setUp } from '../src/index.ts';

const FACTIONS = ['marquise', 'eyrie', 'alliance', 'vagabond'];
const [MARQUISE, EYRIE, ALLIANCE, VAGABOND] = [0, 1, 2, 3];

/** What a faction expects of the first position of a game, after `arrange` has changed it. */
function expects(seat: Seat, arrange: (s: GameState) => void = () => {}): number {
  const { state: s } = begin(setUp(FACTIONS, [1, 2, 3, 4]), 0, rules);
  s.board.c1?.warriors && Object.assign(s.board.c1.warriors, { [MARQUISE]: 5 });
  s.board.c3?.buildings.push({ seat: EYRIE, name: 'roost' });
  if (s.board.c3) s.board.c3.warriors = { [EYRIE]: 6 };
  const eyrie = s.seats[EYRIE];
  if (eyrie) eyrie.own = { leader: 'charismatic', faceDown: [], carriedOut: { turn: 0, orders: [] } };
  arrange(s);
  return rules.factions[FACTIONS[seat] ?? '']?.prospects?.({ s, rules }, seat, 4) ?? Number.NaN;
}
const items = (s: GameState, change: { exhausted?: boolean; damaged?: boolean }) => {
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f'])
    s.seats[VAGABOND]?.items.push({ id, item: 'sword', exhausted: false, damaged: false, ...change });
};

test('the Marquise wants wood where it can be used', () => {
  const wood = (at: string) => (s: GameState) => {
    for (let i = 0; i < 2; i++) s.board[at]?.tokens.push({ seat: MARQUISE, name: 'wood' });
    // With one sawmill built, the next workshop costs one wood more than that brings.
    Object.assign(s.seats[MARQUISE]?.supply ?? {}, { sawmill: 5, workshop: 4, recruiter: 5 });
  };
  expect(expects(MARQUISE, wood('c1'))).toBeGreaterThan(expects(MARQUISE, wood('c3')));
});

test('for the Eyrie, an order is good if it can be carried out, and one that never can is bad', () => {
  const order = (column: string, card: string) => (s: GameState) =>
    void s.seats[EYRIE]?.piles[column]?.push(card);
  const none = expects(EYRIE);
  expect(expects(EYRIE, order('move', 'armorers-bird-1'))).toBeGreaterThan(none);
  // Without a second clearing to rule, there is no place for a roost.
  const stuck = expects(EYRIE, order('build', 'armorers-bird-1'));
  expect(stuck).toBeLessThan(expects(EYRIE, order('move', 'armorers-bird-1')));
});

test('the Alliance want supporters and officers', () => {
  const none = expects(ALLIANCE);
  expect(
    expects(ALLIANCE, (s) => s.seats[ALLIANCE]?.piles.supporters?.push('armorers-bird-1')),
  ).toBeGreaterThan(none);
  expect(
    expects(ALLIANCE, (s) => {
      if (s.seats[ALLIANCE]) s.seats[ALLIANCE].boxed = 2;
    }),
  ).toBeGreaterThan(none);
});

test('the Vagabond wants items that are ready, then exhausted ones, and damaged ones least', () => {
  const [ready, exhausted, damaged] = [{}, { exhausted: true }, { damaged: true }].map((change) =>
    expects(VAGABOND, (s) => items(s, change)),
  );
  expect(ready).toBeGreaterThan(exhausted ?? 0);
  expect(exhausted).toBeGreaterThan(damaged ?? 0);
});
