import { CLOCKWORK, getMap, markersOf, rules, type Session, setUp, startSession } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { act, decisionOf, namesFor, publicLog, roomFor } from '../../test/fixtures.ts';
import { playAtRandom } from '../../test/randomGame.ts';
import { Room } from '../../ui/Room.tsx';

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

/** Every bot with all of its traits. */
const clockwork = Object.fromEntries(
  CLOCKWORK.map((id) => [
    id,
    { level: 'nightmare' as const, traits: Object.keys(rules.factions[id]?.automaton?.traits ?? {}) },
  ]),
);
const table = (factions: string[], seed = 1) =>
  startSession(setUp(factions, [seed, 2, 3, 4], { map: 'autumn', deck: 'base', clockwork }));
function until(start: Session, isIt: (s: Session) => boolean): Session {
  let game = start;
  for (let i = 0; i < 400 && !isIt(game); i++) {
    const { options } = decisionOf(game);
    const o = options.find((x) => /^(end|continue)$/.test(x.id)) ?? options[0];
    game = act(game, o?.id ?? '');
  }
  expect(isIt(game)).toBe(true);
  return game;
}

test.each([
  [['duchy', 'clockwork-marquise', 'clockwork-eyrie', 'clockwork-alliance', 'clockwork-vagabot']],
  [['marquise', 'clockwork-duchy', 'clockwork-corvid', 'clockwork-cult', 'clockwork-riverfolk']],
])('games of %s have words for every decision and everything that happens', (factions) => {
  const kinds = new Set<string>();
  let all = '';
  for (let seed = 1; seed <= 2; seed++) {
    const game = playAtRandom(table(factions, seed), seed, 700, (d) => kinds.add(d.kind));
    for (const viewer of [0, null]) {
      const lines = groupLog(publicLog(game, viewer), namesFor(game)).flatMap((g) =>
        g.lines.map((l) => l.text),
      );
      expect(lines.filter((x) => /undefined|null|clockwork|post-|garden-|lostSouls|\bc\d/.test(x))).toEqual(
        [],
      );
      all += lines.join('\n');
    }
  }
  expect(all).toContain('Ben revealed ');
  expect(all).toContain(' as order card.');
  // With the Lizards at the table, that goes to the Lost Souls.
  expect(all).toMatch(/discarded their order card, |discarded .* to the Lost Souls/);
  for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
});

describe('the Riverfolk Robots', () => {
  const asked = () =>
    until(
      table(['marquise', 'clockwork-riverfolk']),
      (s) => decisionOf(s).kind === 'clockwork-riverfolk.services',
    );
  test('sell cards from their Market on the small board (Rootbotics 9.2.3)', () => {
    const game = asked();
    show(roomFor(game, 0));
    const market = screen.getByRole('list', { name: 'Their Market, open to everyone' });
    const [card] = within(market).getAllByRole('button', { name: /^Buy / });
    expect(card).toBeDefined();
    if (card) fireEvent.click(card);
    expect(sent()?.optionId).toMatch(/^buy-card:/);
  });
  test('sell services there too, and say for how much', () => {
    show(roomFor(asked(), 0));
    const services = screen.getByRole('list', { name: 'Services and what they cost' });
    fireEvent.click(within(services).getByRole('button', { name: /Riverboats.*2/ }));
    expect(sent()).toMatchObject({ optionId: 'buy-boats' });
  });
});

describe('at the table', () => {
  const game = () =>
    until(
      table(['marquise', 'clockwork-duchy', 'clockwork-corvid']),
      (s) => s.state.turn.seat === 1 && s.state.turn.phase === 'daylight',
    );
  test('the banner says what the bot does now', () => {
    show(roomFor(game(), 0));
    const banner = screen.getByRole('region', { name: 'Whose turn it is' });
    expect(banner.textContent).toMatch(/Next: (Dig|Battle|Build)/);
    expect(banner.textContent).not.toContain('Waiting on');
  });
  test('nobody is offered to decline ambushes, because bots know none (Rootbotics 2.8.2)', () => {
    show(roomFor(game(), 0));
    expect(screen.queryByRole('checkbox', { name: /No ambushes/ })).toBeNull();
  });
  test('the map shows the priority markers while a bot is read about (Rootbotics 3.1)', () => {
    show(roomFor(game(), 0));
    const markers = () =>
      [...document.querySelectorAll('[data-priority]')].map((x) => x.getAttribute('data-priority'));
    expect(markers()).toEqual([]);
    const [more] = screen.getAllByRole('button', { name: /More about Ben|Ben/, expanded: false });
    if (more) fireEvent.click(more);
    expect(markers()).toHaveLength(getMap('autumn').clearings.length);
    expect(new Set(markers()).size).toBe(markersOf('autumn').length);
  });
});
