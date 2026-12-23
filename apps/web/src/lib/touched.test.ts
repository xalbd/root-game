import type { PublicEvent } from '@root/engine';
import { expect, test } from 'vitest';
import { touchedBy } from './touched.ts';

const lost = (...seats: number[]) =>
  ({
    type: 'piecesRemoved',
    cause: 'effect',
    pieces: seats.map((seat) => ({ seat, kind: 'warrior', name: 'warrior', count: 1, at: 'c1', by: 0 })),
  }) as PublicEvent;

test('whoever lost pieces, but never who did it', () => {
  expect(touchedBy(lost(1, 2, 1), 0)).toEqual([1, 2]);
  expect(touchedBy(lost(0), 0)).toEqual([]);
});

test('both ends of a card that changed hands', () => {
  const given = {
    type: 'cardMoved',
    card: null,
    from: { zone: 'hand', seat: 1 },
    to: { zone: 'hand', seat: 2 },
  } as const;
  expect(touchedBy(given, 0)).toEqual([1, 2]);
  expect(touchedBy(given, 1)).toEqual([2]);
});

test('not whoever plays a card in the turn of another, but whoever gets one', () => {
  const hand = { zone: 'hand', seat: 1 } as const;
  expect(touchedBy({ type: 'cardMoved', card: null, from: hand, to: { zone: 'discard' } }, 0)).toEqual([]);
  expect(touchedBy({ type: 'cardMoved', card: null, from: { zone: 'deck' }, to: hand }, 0)).toEqual([1]);
});

test('whoever is attacked', () => {
  expect(touchedBy({ type: 'battleStarted', attacker: 0, defender: 1, at: 'c1' }, 0)).toEqual([1]);
});
