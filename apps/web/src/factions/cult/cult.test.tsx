import type { CardId, GameState } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { warningFor } from '../../lib/warning.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { act, decisionOf, namesFor, publicLog, realGame, roomFor } from '../../test/fixtures.ts';
import { playAtRandom } from '../../test/randomGame.ts';
import { Room } from '../../ui/Room.tsx';

/* The table with Ana as the Cult, Ben as the Marquise and Cat as the Eyrie. */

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
const sent = () => FakeSocket.last.sent.map((s) => JSON.parse(s)).find((m) => m.type === 'intent')?.intent;
const texts = (s: Parameters<typeof publicLog>[0], viewer: number | null) =>
  groupLog(publicLog(s, viewer), namesFor(s)).flatMap((g) => g.lines.map((l) => l.text));

const [ANVIL, COBBLER, SAPPERS] = ['anvil-fox-1', 'cobbler-rabbit-1', 'sappers-bird-1'] as const;
const cultGame = (hand: CardId[], arrange?: (s: GameState) => void) =>
  realGame(
    (s) => {
      s.deck = [...s.deck, ...s.hands.flat()].filter((card) => !hand.includes(card));
      s.hands = s.hands.map((_, seat) => (seat === 0 ? [...hand] : s.deck.splice(0, 3)));
      arrange?.(s);
    },
    ['cult', 'marquise', 'eyrie'],
  );
/** The Cult starts in the last corner, across from the keep or the roost. */
function settled(hand: CardId[], outcast = 'fox') {
  let game = cultGame(hand);
  while (decisionOf(game).kind !== 'cult.outcast') game = act(game, decisionOf(game).options[0]?.id ?? '');
  return act(game, `outcast:${outcast}`);
}

test('the first Outcast is chosen on the board', () => {
  let game = cultGame([ANVIL]);
  while (decisionOf(game).kind !== 'cult.outcast') game = act(game, decisionOf(game).options[0]?.id ?? '');
  show(roomFor(game, 0));
  const [box] = screen.getAllByRole('group', { name: 'Outcast' });
  fireEvent.click(within(box as HTMLElement).getByRole('button', { name: 'Rabbits' }));
  expect(sent()).toMatchObject({ optionId: 'outcast:rabbit' });
});

test('the Lost Souls lie beside the map, for everyone to open', () => {
  const game = act(settled([SAPPERS]), 'end');
  for (const s of [game.state.seats[0]]) s?.piles.lostSouls?.push(ANVIL, COBBLER);
  for (const viewer of [0, 1]) {
    show(roomFor(game, viewer));
    const pile = screen.getByRole('button', { name: /^Lost Souls/ });
    expect(pile.textContent).toContain('Lost Souls 2');
    fireEvent.click(pile);
    expect(screen.getByRole('region', { name: 'Lost Souls' }).querySelectorAll('img')).toHaveLength(2);
  }
});

describe('the log', () => {
  test('names the Outcast, revealed cards and what is taken back', () => {
    let game = settled([SAPPERS, ANVIL]);
    expect(texts(game, 1)).toContain('Foxes are the Outcast now.');
    game = act(game, `sacrifice:${SAPPERS}`);
    expect(texts(game, 1).slice(-2)).toEqual(['Ana revealed Sappers (Bird).', 'Ana gained 1 acolyte.']);
    game = act(game, 'end');
    expect(texts(game, 1)).toContain('Ana took back Sappers (Bird).');
  });
  test('whole games have words for every decision and everything that happens', () => {
    const kinds = new Set<string>();
    let all = '';
    for (let seed = 1; seed <= 6; seed++) {
      const game = playAtRandom(cultGame([]), seed, 500, (d) => kinds.add(d.kind));
      for (const viewer of [0, 1, null]) {
        const lines = texts(game, viewer);
        expect(lines.filter((x) => /undefined|null|cult|garden-|lostSouls|\bc\d/.test(x))).toEqual([]);
        all += lines.join('\n');
      }
    }
    for (const what of [
      'Hated Outcast',
      'to the Lost Souls',
      'Crusade: ',
      'Convert: ',
      'Fear of the Faithful: ',
    ])
      expect(all).toContain(what);
    expect(kinds).toContain('cult.crusade');
    for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
  });
});

test('of two enemy buildings, the one that makes way for a garden is clicked on the map', () => {
  const game = act(settled([ANVIL, COBBLER], 'fox'), 'end');
  const s = game.state;
  s.turn.phase = 'birdsong';
  const decision = decisionOf(game);
  const at = { at: 'clearing', clearing: 'c6' } as const;
  const [clearing] = [s.board.c6];
  if (!clearing) throw new Error('no such clearing');
  clearing.buildings = ['sawmill', 'workshop'].map((name) => ({ seat: 1, name }));
  decision.options = ['sawmill', 'workshop'].map((name) => ({
    id: `sanctify:c6:${name}`,
    action: 'sanctify',
    label: 'Sanctify',
    subject: { type: 'piece', seat: 1, kind: 'building', name },
    from: at,
    to: at,
    target: 1,
  }));
  decision.seat = 0;
  show(roomFor(game, 0));
  const [sanctify] = screen.getAllByRole('button', { name: /^Sanctify/ });
  fireEvent.click(sanctify as HTMLElement);
  expect(document.body.textContent).toMatch(/Sanctify in .*which building\?/);
  expect(document.body.textContent).toContain('Click a building with a violet edge in');
  fireEvent.click(screen.getByRole('button', { name: 'Ben: Workshop' }));
  const [confirm] = screen.getAllByRole('button', { name: /^Sanctify Ben's workshop/ });
  fireEvent.click(confirm as HTMLElement);
  expect(sent()).toMatchObject({ optionId: 'sanctify:c6:workshop' });
});

test('revealed cards can be seen, and scoring 0 points needs a second look', () => {
  let game = settled([ANVIL, COBBLER, SAPPERS]);
  for (let i = 0; i < 40 && !(decisionOf(game).seat === 0 && game.state.turn.phase === 'daylight'); i++)
    game = act(
      game,
      (decisionOf(game).options.find((o) => o.action === 'end') ?? decisionOf(game).options[0])?.id ?? '',
    );
  const room = roomFor(game, 0);
  const [own] = room.view?.seats ?? [];
  if (own) own.piles.revealed = { count: 2, cards: [ANVIL, COBBLER] };
  show(room);
  fireEvent.click(screen.getByRole('button', { name: /^Revealed/ }));
  expect(screen.getByRole('heading', { name: 'Revealed cards' })).toBeTruthy();
  const score = { id: 'x', action: 'ritual', label: 'Score' };
  expect(warningFor(own)({ ...score, points: 0 })).toContain('for 0 points');
  expect(warningFor(own)({ ...score, points: 2 })).toBeNull();
});
