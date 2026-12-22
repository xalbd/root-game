import type { PublicLogEntry } from '@root/protocol';
import { expect, test } from 'vitest';
import { playedLog, positionsIn } from './replay.ts';

const step = (version: number): PublicLogEntry => ({ type: 'step', version, seat: 0, events: [] });

test('what was taken back is no position, and neither is the undo or a player who rejoins', () => {
  const log: PublicLogEntry[] = [
    { type: 'start', version: 0, events: [] },
    step(1),
    step(2),
    { type: 'undo', version: 3, seat: 0, toVersion: 1, agreed: false },
    step(4),
    { type: 'rejoin', version: 4, seat: 1, by: 0 },
  ];
  expect(positionsIn(playedLog(log))).toEqual([0, 1, 4]);
});
