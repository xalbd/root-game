import { existsSync } from 'node:fs';
import type { PublicEvent } from '@root/engine';
import { expect, test } from 'vitest';
import { act, newGame, publicLog } from '../test/fixtures.ts';
import { eventsSince } from './motion.ts';
import { type Moment, RECORDINGS, signalFor, soundsOf } from './sounds.ts';

const heard = (events: PublicEvent[], how = {}) => soundsOf(events, how).map((s) => s.what);

test('every recording is there', () => {
  for (const name of Object.values(RECORDINGS).flat())
    expect(existsSync(`public/sounds/${name}.mp3`), name).toBe(true);
});

test('a warrior is heard when it gets there, and at once if the player put it there', () => {
  const before = newGame(2, (s) => {
    s.board.c5 = { warriors: { 0: 2 }, buildings: [], tokens: [], ruin: null };
  });
  const after = act(before, 'move:c5:c1', 1);
  const events = eventsSince(publicLog(after, 1), publicLog(before, 1).length);
  expect(soundsOf(events)).toEqual([{ what: 'wood', after: 510, loud: 1 }]);
  expect(soundsOf(events, { dropped: true })[0]?.after).toBe(0);
  expect(soundsOf(events, { still: true })[0]?.after).toBe(0);
});

test('a drawn card sounds the same to everyone', () => {
  const before = newGame(2);
  const after = act(before, 'draw');
  const [own, others, watching] = [0, 1, null].map((viewer) =>
    soundsOf(eventsSince(publicLog(after, viewer), publicLog(before, viewer).length)),
  );
  expect(own?.map((s) => s.what)).toEqual(['card']);
  expect(others).toEqual(own);
  expect(watching).toEqual(own);
});

test('losses follow the dice', () => {
  const nobody = { rolled: 0, capped: 0, extra: 0 };
  const sounds = soundsOf([
    { type: 'battleStarted', attacker: 0, defender: 1, at: 'c1' },
    {
      type: 'diceRolled',
      attacker: 0,
      defender: 1,
      dice: [1, 0],
      hits: { attacker: { ...nobody, rolled: 1, capped: 1 }, defender: nobody },
    },
    {
      type: 'piecesRemoved',
      cause: 'battle',
      pieces: [{ seat: 1, kind: 'warrior', name: 'warrior', count: 1, at: 'c1', by: 0 }],
    },
  ]);
  const when = (what: string) => sounds.find((s) => s.what === what)?.after ?? Number.NaN;
  expect(when('dice')).toBeGreaterThan(when('drum'));
  expect(when('wood')).toBeGreaterThan(when('dice'));
});

test('points are notes that go up, or down if they are lost', () => {
  const scored = (points: number) =>
    soundsOf([{ type: 'scored', seat: 0, points, reason: '' }]).map((s) => s.pitch ?? 0);
  expect(scored(3)).toEqual([12, 14, 16]);
  expect(scored(-2)).toEqual([7, 5]);
  expect(scored(12)).toHaveLength(5);
  expect(scored(0)).toEqual([]);
});

test('a lot at once is no more than a handful', () => {
  const placed = { type: 'piecesPlaced', at: 'c1', seat: 0, kind: 'warrior', name: 'warrior' } as const;
  expect(heard([{ ...placed, count: 12 }])).toEqual(['wood', 'wood', 'wood']);
});

test('calls the player for their turn, for a question in between, and at the end', () => {
  const idle: Moment = { yourTurn: null, asked: null, isOver: false };
  const mine: Moment = { yourTurn: 4, asked: 'd9', isOver: false };
  const asked: Moment = { ...idle, asked: 'd7' };
  expect(signalFor(idle, mine, false)).toBe('turn');
  expect(signalFor(idle, asked, false)).toBe('asked');
  expect(signalFor(asked, { ...asked, asked: 'd8' }, false)).toBeNull();
  expect(signalFor(asked, idle, false)).toBeNull();
  expect(signalFor(mine, { ...mine, isOver: true }, false)).toBe('over');
  // While others answered in the middle of their turn.
  const waiting = { ...mine, asked: null };
  expect(signalFor(waiting, mine, false)).toBeNull();
  expect(signalFor(waiting, mine, true)).toBe('asked');
});
