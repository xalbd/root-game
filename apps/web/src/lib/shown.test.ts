import type { PublicEvent, Seat, Zone } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { expect, test } from 'vitest';
import { shownHands } from './shown.ts';

const log = (...events: PublicEvent[]): PublicLogEntry[] =>
  events.map((event, i) => ({ type: 'step', version: i + 1, seat: 0, events: [event] }));
const turn = (seat: Seat): PublicEvent => ({ type: 'turnStarted', seat, number: 1 });
const shows = (seat: Seat): PublicEvent => ({ type: 'handShown', seat, to: 0, count: 0, cards: [] });
const seats = (...events: PublicEvent[]) => shownHands(log(...events), 0, -1).map((h) => h.seat);

test('a hand stays until you have had a whole turn since', () => {
  expect(seats(turn(1), shows(1), turn(2))).toEqual([1]);
  expect(seats(turn(1), shows(1), turn(2), turn(0))).toEqual([1]);
  expect(seats(turn(1), shows(1), turn(2), turn(0), turn(1))).toEqual([]);
});
test('one that you saw in your own turn stays for the next', () => {
  expect(seats(turn(0), shows(1), turn(1))).toEqual([1]);
  expect(seats(turn(0), shows(1), turn(1), turn(0), turn(1))).toEqual([]);
});
test('cards that you see leave the hand are gone, until they come back', () => {
  const hand: Zone = { zone: 'hand', seat: 1 };
  const discard: Zone = { zone: 'discard' };
  const cards = ['a', 'b'];
  const shown: PublicEvent = { type: 'handShown', seat: 1, to: 0, count: 2, cards };
  const gone = (...events: PublicEvent[]) => shownHands(log(shown, ...events), 0, -1).map((h) => h.gone);
  const spent: PublicEvent = { type: 'cardMoved', card: 'a', from: hand, to: discard };
  expect(gone()).toEqual([[]]);
  expect(gone(spent)).toEqual([['a']]);
  expect(gone(spent, { type: 'cardMoved', card: 'a', from: discard, to: hand })).toEqual([[]]);
  expect(gone({ type: 'cardMoved', card: null, from: hand, to: hand })).toEqual([[]]);
  expect(gone(spent, shown)).toEqual([[]]);
  // It left face down, and turns up in somebody else's hand.
  const other: Zone = { zone: 'hand', seat: 2 };
  expect(gone({ type: 'cardMoved', card: 'b', from: other, to: discard })).toEqual([['b']]);
});
test('seeing it again starts over', () => {
  expect(seats(turn(1), shows(1), turn(0), shows(1), turn(1))).toEqual([1]);
});
