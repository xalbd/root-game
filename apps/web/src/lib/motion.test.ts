import { expect, test } from 'vitest';
import { act, newGame, publicLog, realGame, vagabondGame } from '../test/fixtures.ts';
import { flightsSince, motionsSince } from './motion.ts';

test('pieces that moved, with where from and to', () => {
  const before = newGame(2, (s) => {
    s.board.c5 = { warriors: { 0: 2 }, buildings: [], tokens: [], ruin: null };
  });
  const after = act(before, 'move:c5:c1', 1);
  const log = publicLog(after, 1);
  expect(motionsSince(log, publicLog(before, 1).length)).toEqual([
    [
      {
        type: 'move',
        seat: 0,
        kind: 'warrior',
        name: 'warrior',
        count: 1,
        from: { at: 'clearing', clearing: 'c5' },
        to: { at: 'clearing', clearing: 'c1' },
      },
    ],
  ]);
});

test('nothing when a game is opened, or when a lot was missed', () => {
  const log = publicLog(vagabondGame(), null);
  expect(log.length).toBeGreaterThan(4);
  expect(motionsSince(log, 0)).toEqual([]);
  expect(motionsSince(log, 1)).toEqual([]);
});

test('everyone sees the same, whatever they may know about cards', () => {
  const game = vagabondGame();
  const seen = [0, 1, 2, null].map((viewer) => {
    const log = publicLog(game, viewer);
    return motionsSince(log, log.length - 2);
  });
  for (const motions of seen) expect(motions).toEqual(seen[0]);
});

test('a drawn card has a face only for whoever drew it', () => {
  const before = newGame(2);
  const after = act(before, 'draw');
  const drawn = after.state.hands[0]?.at(-1);
  const seenBy = (viewer: number | null) =>
    flightsSince(publicLog(after, viewer), publicLog(before, viewer).length);
  const [from, to] = [{ zone: 'deck' }, { zone: 'hand', seat: 0 }];
  expect(seenBy(0)).toEqual([{ card: drawn, from, to }]);
  for (const other of [1, null]) expect(seenBy(other)).toEqual([{ card: null, from, to }]);
});

test('a crafted item comes from the supply, after its card is put down', () => {
  const before = realGame((s) => {
    s.hands[0] = ['root-tea-mouse-1'];
  });
  const craft = before.state.pending[0]?.options.find((o) => o.action === 'craft');
  const after = act(before, craft?.id ?? '');
  const seen = flightsSince(publicLog(after, 1), publicLog(before, 1).length);
  expect(seen.map((x) => ('item' in x ? x.item.item : x.card))).toEqual([
    'root-tea-mouse-1',
    'tea',
    'root-tea-mouse-1',
  ]);
  expect(seen[1]).toMatchObject({ from: { zone: 'supply' }, to: { zone: 'seat', seat: 0 } });
});
