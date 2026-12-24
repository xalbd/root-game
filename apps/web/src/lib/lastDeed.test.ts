import { type PublicEvent, viewFor } from '@root/engine';
import { expect, test } from 'vitest';
import { act, newGame, publicLog, vagabondGame } from '../test/fixtures.ts';
import { isAbout, lastDeed } from './lastDeed.ts';
import type { LogGroup } from './log.ts';

const at = (clearing: string) => ({ at: 'clearing', clearing });
const start = newGame(2, (s) => {
  s.board.c5 = { warriors: { 0: 2 }, buildings: [], tokens: [], ruin: null };
});

test('a move, until something else happens on the map', () => {
  expect(lastDeed(publicLog(start, 1))).toBeNull();
  const moved = act(start, 'move:c5:c1', 1);
  const deed = {
    seat: 0,
    version: moved.version,
    places: [],
    moves: [{ from: at('c5'), to: at('c1'), warriors: 1 }],
  };
  expect(lastDeed(publicLog(moved, 1))).toEqual(deed);
  expect(lastDeed(publicLog(act(moved, 'end'), 1))).toEqual(deed);
});

test('not an action that was taken back', () => {
  const log = publicLog(act(start, 'move:c5:c1', 1), 1);
  const version = log.at(-1)?.version ?? 0;
  const undo = {
    type: 'undo' as const,
    version: version + 1,
    seat: 0,
    toVersion: version - 1,
    agreed: false,
  };
  expect(lastDeed([...log, undo])).toBeNull();
});

test('a battle belongs to whoever attacked, also after others have answered', () => {
  let game = act(newGame(2), 'battle:c6:1');
  while (viewFor(game.state, null).battle) game = act(game, game.state.pending[0]?.options[0]?.id ?? '');
  expect(lastDeed(publicLog(game, null))).toMatchObject({ seat: 0, places: ['c6'] });
});

test('everyone sees the same, whatever they may know about cards', () => {
  const game = vagabondGame();
  const seen = [0, 1, 2, null].map((viewer) => lastDeed(publicLog(game, viewer)));
  for (const deed of seen) expect(deed).toEqual(seen[0]);
});

test('is marked only while the newest lines are about it', () => {
  const deed = { seat: 0, version: 5, places: ['c1'], moves: [] };
  const newest = (seat: number, version: number): LogGroup => ({
    key: 0,
    seat,
    version,
    kind: 'action',
    lines: [],
  });
  expect(isAbout(deed, newest(0, 5))).toBe(true);
  // A battle began earlier than it ended.
  expect(isAbout(deed, newest(0, 3))).toBe(true);
  expect(isAbout(deed, newest(0, 6))).toBe(false);
  // What the end of a turn set off.
  expect(isAbout(deed, newest(1, 5))).toBe(false);
});

test('where something was built, and not where its wood came from', () => {
  const wood = { seat: 0, by: 0, kind: 'token', name: 'wood', count: 1 } as const;
  const events: PublicEvent[] = [
    { type: 'piecesRemoved', cause: 'cost', pieces: ['c1', 'c5'].map((at) => ({ ...wood, at })) },
    { type: 'piecesPlaced', at: 'c4', seat: 0, kind: 'building', name: 'sawmill', count: 1 },
  ];
  const [entry] = publicLog(act(start, 'move:c5:c1', 1), 1).filter((e) => e.type === 'step');
  if (!entry) throw new Error('no step');
  expect(lastDeed([{ ...entry, events }])?.places).toEqual(['c4']);
});
