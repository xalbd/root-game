import type { ClearingId, GameState, Plot, Session } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { act, decisionOf, namesFor, publicLog, realGame, roomFor } from '../../test/fixtures.ts';
import { playAtRandom } from '../../test/randomGame.ts';
import { Room } from '../../ui/Room.tsx';

/* The table with Ana as the Corvids, Ben as the Marquise and Cat as the Eyrie. */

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
const texts = (s: Session, viewer: number | null) =>
  groupLog(publicLog(s, viewer), namesFor(s)).flatMap((g) => g.lines.map((l) => l.text));

const corvidGame = () => realGame(undefined, ['corvid', 'marquise', 'eyrie']);
/** Ana's first Daylight. Everybody else ends their turns at once. */
function daylight(): Session {
  let game = corvidGame();
  for (let i = 0; i < 60; i++) {
    const d = decisionOf(game);
    if (d.seat === 0 && d.kind === 'turn.action' && game.state.turn.phase === 'daylight') return game;
    game = act(game, (d.options.find((o) => o.action === 'end') ?? d.options[0])?.id ?? '');
  }
  throw new Error('the Corvids never got a turn');
}
function lay(s: GameState, at: ClearingId, plot: Plot, isUp: boolean) {
  const [seat] = s.seats;
  if (!seat) throw new Error('nobody plays');
  s.board[at]?.tokens.push({ seat: 0, name: 'plot' });
  seat.supply.plot = (seat.supply.plot ?? 0) - 1;
  (seat.own as { plots: Record<ClearingId, unknown> }).plots[at] = { plot, isUp };
}
const clearing = (name: RegExp) =>
  screen
    .getAllByRole('button', { name })
    .find((b) => b.tagName === 'g')
    ?.getAttribute('aria-label');

test('only the Corvids are told what lies face down, on the map and on their board', () => {
  const game = daylight();
  lay(game.state, 'c6', 'bomb', false);
  lay(game.state, 'c3', 'snare', true);
  show(roomFor(game, 0));
  expect(clearing(/^Fox 6/)).toContain('a bomb (hidden from the others)');
  const [plots] = screen.getAllByRole('group', { name: 'Plots' });
  expect(within(plots as HTMLElement).getByRole('button', { name: /^Bomb: 1 left/ })).toBeTruthy();
  show(roomFor(game, 1));
  expect(clearing(/^Fox 6/)).toContain('a plot');
  expect(clearing(/^Fox 6/)).not.toContain('bomb');
  expect(clearing(/^Mouse 3/)).toContain('a snare (face up)');
});

test('whole games have words for every decision and everything that happens', () => {
  const kinds = new Set<string>();
  let all = '';
  for (let seed = 1; seed <= 8; seed++) {
    const game = playAtRandom(corvidGame(), seed, 500, (d) => kinds.add(d.kind));
    for (const viewer of [0, 1, null]) {
      const lines = texts(game, viewer);
      expect(lines.filter((x) => /undefined|null|corvid|\bc\d/.test(x))).toEqual([]);
      all += `${lines.join('\n')}\n`;
    }
  }
  for (const what of [
    'placed a plot in',
    'Ana flipped a ',
    'swapped the plots',
    ' exposed the ',
    'which was wrong.',
    'was a raid.',
  ])
    expect(all).toContain(what);
  for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
});
