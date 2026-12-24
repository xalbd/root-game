import type { PublicEvent } from '@root/engine';
import { expect, test } from 'vitest';
import { realGame, roomFor } from '../test/fixtures.ts';
import { makeNames } from './names.ts';
import { cardOfBox, countOn, warriorsOn } from './onCards.ts';
import { sentences } from './sentence.ts';

const CARD = 'coffin-makers-rabbit-1';

test('warriors lie on the card that keeps them, and on no other', () => {
  const seat = { boxes: { coffins: { 0: 3, 1: 0, 2: 4 } } };
  expect(warriorsOn(seat, CARD)).toEqual([
    [0, 3],
    [2, 4],
  ]);
  expect([countOn(seat, CARD), countOn(seat, 'tunnels-rabbit-1'), countOn({}, CARD)]).toEqual([7, 0, 0]);
  expect([cardOfBox('coffins'), cardOfBox('funds'), cardOfBox(null)]).toEqual([
    'Coffin Makers',
    undefined,
    undefined,
  ]);
});

test('what goes there and back is one sentence each', () => {
  const { players, view } = roomFor(realGame(), null);
  if (!view) throw new Error('no view');
  const names = makeNames(
    players,
    view.seats.map((s) => s.faction),
    view,
  );
  const kept = (owner: number, count: number, from: string | null, to: string | null): PublicEvent => ({
    type: 'warriorsKept',
    seat: 0,
    owner,
    count,
    from,
    to,
  });
  const said = (...events: PublicEvent[]) => sentences(events, names).map((l) => l.text);
  expect(said(kept(0, 2, null, 'coffins'), kept(1, 1, null, 'coffins'))).toEqual([
    "3 warriors went onto Ana's Coffin Makers.",
  ]);
  expect(said(kept(0, 1, 'coffins', null), kept(1, 1, 'coffins', null))).toEqual([
    "2 warriors on Ana's Coffin Makers went back to the supply.",
  ]);
});
