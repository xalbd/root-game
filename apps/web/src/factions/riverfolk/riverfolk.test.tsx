import type { GameState, Session } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { act, decisionOf, namesFor, publicLog, realGame, roomFor } from '../../test/fixtures.ts';
import { playAtRandom } from '../../test/randomGame.ts';
import { Room } from '../../ui/Room.tsx';

/* The table with Ana as the Riverfolk, Ben as the Marquise and Cat as the Eyrie. */

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  Element.prototype.scrollTo = () => {};
  localStorage.clear();
  FakeSocket.all = [];
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show(room: RoomState) {
  cleanup();
  render(<Room code={room.code} />);
  change(() => FakeSocket.last.accept());
  FakeSocket.last.readyState = FakeSocket.OPEN;
  change(() => FakeSocket.last.receive(room));
}
const sent = () =>
  FakeSocket.last.sent.map((s) => JSON.parse(s)).findLast((m) => m.type === 'intent')?.intent;
const texts = (s: Parameters<typeof publicLog>[0], viewer: number | null) =>
  groupLog(publicLog(s, viewer), namesFor(s)).flatMap((g) => g.lines.map((l) => l.text));

const HAND = ['anvil-fox-1', 'cobbler-rabbit-1', 'sappers-bird-1'];
const riverGame = () =>
  realGame(
    (s: GameState) => {
      s.deck = [...s.deck, ...s.hands.flat()].filter((card) => !HAND.includes(card));
      s.hands = s.hands.map((_, seat) => (seat === 0 ? [...HAND] : s.deck.splice(0, 3)));
    },
    ['riverfolk', 'marquise', 'eyrie'],
  );
/** Goes on with the first option, except that every service costs 2, until this question comes up. */
function until(kind: string): Session {
  let game = riverGame();
  for (let i = 0; i < 60 && decisionOf(game).kind !== kind; i++) {
    const { options } = decisionOf(game);
    const o =
      options.find((x) => x.id === 'continue') ??
      options.find((x) => /^price:\w+:2$/.test(x.id)) ??
      options.find((x) => x.id === 'end') ??
      options[0];
    game = act(game, o?.id ?? '');
  }
  expect(decisionOf(game).kind).toBe(kind);
  return game;
}

test('costs are set on the Services tracks', () => {
  show(roomFor(until('riverfolk.firstPrices'), 0));
  const [box] = screen.getAllByRole('group', { name: 'Services' });
  fireEvent.click(within(box as HTMLElement).getByRole('button', { name: 'Riverboats: cost 3' }));
  expect(sent()).toMatchObject({ optionId: 'price:boats:3' });
});

describe('a buyer', () => {
  test('buys what is for sale on the small board, and reads there what it does', () => {
    const game = until('riverfolk.services');
    const { seat } = decisionOf(game);
    show(roomFor(game, seat));
    const services = screen.getByRole('list', { name: 'Services and what they cost' });
    expect(within(services).getAllByRole('button')).toHaveLength(3);
    expect(document.body.textContent).toContain('rivers are paths for you until the end of your turn');
    fireEvent.click(within(services).getByRole('button', { name: /Riverboats/ }));
    expect(sent()).toMatchObject({ optionId: 'buy-boats' });
  });
  test('takes a card out of the open hand', () => {
    const game = until('riverfolk.services');
    show(roomFor(game, decisionOf(game).seat));
    const hand = screen.getByRole('list', { name: 'Their hand, open to everyone' });
    fireEvent.click(within(hand).getByRole('button', { name: /Buy Cobbler/ }));
    expect(sent()).toMatchObject({ optionId: 'buy-card:cobbler-rabbit-1' });
  });
});

test('the hand lies open for everyone, but others can only read it outside of their turn', () => {
  const game = until('riverfolk.services');
  for (const viewer of [1, 2, null].filter((x) => x !== decisionOf(game).seat)) {
    show(roomFor(game, viewer));
    const hand = screen.getByRole('list', { name: 'Their hand, open to everyone' });
    expect(hand.querySelectorAll('img')).toHaveLength(HAND.length);
    expect(within(hand).queryByRole('button', { name: /Buy/ })).toBeNull();
  }
});

describe('the log', () => {
  test('says who bought what, once', () => {
    let game = until('riverfolk.services');
    const buyer = namesFor(game).seat(decisionOf(game).seat);
    game = act(game, 'buy-card:cobbler-rabbit-1');
    const lines = texts(game, null);
    const at = lines.indexOf(`${buyer} bought a hand card from Ana for 2.`);
    expect(lines[at + 1]).toBe(`Ana gave ${buyer} Cobbler (Rabbit).`);
  });
  test('whole games have words for every decision and everything that happens', () => {
    const kinds = new Set<string>();
    let all = '';
    for (let seed = 1; seed <= 6; seed++) {
      const game = playAtRandom(riverGame(), seed, 500, (d) => kinds.add(d.kind));
      for (const viewer of [0, 1, null]) {
        const lines = texts(game, viewer);
        expect(lines.filter((x) => /undefined|null|riverfolk|post-|track-|\bc\d/.test(x))).toEqual([]);
        expect(lines.filter((x) => /^Ana drew .*Only you/.test(x))).toEqual([]);
        all += `${lines.join('\n')}\n`;
      }
    }
    for (const what of [
      'Protectionism: Ana put 2 warriors into Payments.',
      'Trade post: Ana returned 2 funds to',
      'into Funds.',
      'bought Mercenaries from Ana',
      'Ana committed 1 fund',
      'set the cost of Riverboats to',
    ])
      expect(all).toContain(what);
    for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
  });
});
