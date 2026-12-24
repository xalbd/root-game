import { applyIntent, type Decision, type Session } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { dominanceNeeds, goalOf } from '../../lib/goal.ts';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { decisionOf, namesFor, publicLog, realGame, roomFor } from '../../test/fixtures.ts';
import { playAtRandom } from '../../test/randomGame.ts';
import { Room } from '../../ui/Room.tsx';

/* The table with Ana as the Diaspora, Ben as the Marquise and Cat as the Eyrie. */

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
const texts = (s: Session, viewer: number | null) =>
  groupLog(publicLog(s, viewer), namesFor(s)).flatMap((g) => g.lines.map((l) => l.text));

const frogGame = () => realGame(undefined, ['diaspora', 'marquise', 'eyrie']);
/** Until this is asked, trying one game after another. */
function untilAsked(wanted: (d: Decision, game: Session) => boolean): Session {
  for (let seed = 1; seed <= 30; seed++) {
    let found: Session | undefined;
    playAtRandom(frogGame(), seed, 500, (d, game) => {
      if (wanted(d, game)) found ??= game;
    });
    if (found) return found;
  }
  throw new Error('that was never asked');
}
const supplies = () => within(screen.getByRole('region', { name: 'Shared supplies' }));

test('a card is drawn by clicking the deck or the Pond', () => {
  const game = untilAsked((d) => d.kind === 'card.draw' && d.seat === 0);
  show(roomFor(game, 0));
  fireEvent.click(supplies().getByRole('button', { name: /^Pond \d+, .* on top, draw it$/ }));
  expect(sent()).toMatchObject({ optionId: 'pond' });
  show(roomFor(game, 0));
  fireEvent.click(supplies().getByRole('button', { name: 'Draw from the deck' }));
  expect(sent()).toMatchObject({ optionId: 'deck' });
  // Everybody else can read the Pond, but not draw from it.
  show(roomFor(game, 1));
  expect(supplies().queryByRole('button', { name: 'Draw from the deck' })).toBeNull();
  expect(supplies().getByRole('button', { name: /^Pond \d+, .* on top, open all$/ })).toBeDefined();
});

test('a clearing keeps its name and shows what it counts as', () => {
  const game = untilAsked((_, { state }) =>
    ['peaceful', 'militant'].every((name) =>
      Object.values(state.board).some((c) => c.tokens.some((t) => t.name === name)),
    ),
  );
  show(roomFor(game, 1));
  const labels = [...document.querySelectorAll('[data-drop^="clearing:"][role=button]')].map(
    (x) => x.getAttribute('aria-label') ?? '',
  );
  expect(
    labels.filter((x) => /^(Fox|Rabbit|Mouse) \d+ .*counts as (fox|rabbit|mouse) and frog/.test(x)),
  ).not.toEqual([]);
  expect(labels.filter((x) => /^(Fox|Rabbit|Mouse) \d+ .*counts as frog/.test(x))).not.toEqual([]);
  expect(document.querySelectorAll('[data-counts-as=frog]').length).toBeGreaterThan(1);
});

test('what Frog Dominance needs', () => {
  const room = roomFor(frogGame(), 0);
  const { view } = room;
  const seat = view?.seats[1];
  if (!view || !seat) throw new Error('no view');
  seat.victory = { type: 'dominance', suit: 'frog', card: 'dominance-frog-1' };
  for (const id of ['c2', 'c4', 'c1']) {
    const clearing = view.clearings.find((c) => c.id === id);
    if (clearing) Object.assign(clearing, { ruler: 1, suits: ['frog'] });
  }
  expect(goalOf(seat, view, namesFor(frogGame()))).toMatchObject({
    progress: '2 of 2',
    isMet: true,
    ruled: ['c2', 'c4'],
  });
  expect(dominanceNeeds('frog')).toBe('two enclaves on the river');
});

test('whole games have words for every decision and everything that happens', () => {
  const kinds = new Set<string>();
  let all = '';
  for (let seed = 1; seed <= 6; seed++) {
    const game = playAtRandom(frogGame(), seed, 500, (d) => kinds.add(d.kind));
    for (const viewer of [0, 1, null]) {
      const lines = texts(game, viewer);
      expect(lines.filter((x) => /undefined|null|\bpond\b|diaspora\b|\bc\d/.test(x))).toEqual([]);
      all += `${lines.join('\n')}\n`;
    }
  }
  for (const what of [
    'The 14 frog cards were shuffled into the deck.',
    'Ana placed a Peaceful enclave in',
    'to the Pond.',
    'from the Pond.',
    'Fears Come to Pass: ',
    'Provoke: ',
  ])
    expect(all).toContain(what);
  for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
});

test('the choices of the turn are on the board', () => {
  const game = untilAsked((d) => d.options.some((o) => o.action === 'rally'));
  show(roomFor(game, 0));
  fireEvent.click(
    within(screen.getAllByRole('group', { name: 'Birdsong' })[0] as HTMLElement).getByRole('button', {
      name: /Rally/,
    }),
  );
  expect(sent()).toMatchObject({ optionId: 'rally' });
  expect(applyIntent(game, 0, { decisionId: decisionOf(game).id, optionId: 'rally' }).ok).toBe(true);
});
