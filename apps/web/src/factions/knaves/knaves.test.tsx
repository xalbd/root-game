import { CAPTAINS, type Decision, type Session } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { groupLog } from '../../lib/log.ts';
import { sentences } from '../../lib/sentence.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { decisionOf, namesFor, publicLog, realGame, roomFor } from '../../test/fixtures.ts';
import { playAtRandom } from '../../test/randomGame.ts';
import { Room } from '../../ui/Room.tsx';

/* The table with Ana as the Knaves, Ben as the Marquise and Cat as the Eyrie. */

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

const knavesGame = () => realGame(undefined, ['knaves', 'marquise', 'eyrie']);
/** Until this is asked, trying one game after another. */
function untilAsked(wanted: (d: Decision, game: Session) => boolean): Session {
  for (let seed = 1; seed <= 30; seed++) {
    let found: Session | undefined;
    playAtRandom(knavesGame(), seed, 500, (d, game) => {
      if (!found && wanted(d, game)) found = game;
    });
    if (found) return found;
  }
  throw new Error('that was never asked');
}
const board = (name: string) => within(screen.getAllByRole('group', { name })[0] as HTMLElement);

test('a Captain is readied by clicking their card, and those who have acted lie there faded', () => {
  const game = untilAsked((d) => d.options.filter((o) => o.action === 'ready').length === 2);
  show(roomFor(game, 0));
  const [option] = decisionOf(game).options;
  const captains = board('Captains');
  expect(captains.getAllByRole('button')).toHaveLength(2);
  expect(captains.getByRole('img', { name: /has acted/ })).toBeDefined();
  fireEvent.click(captains.getByRole('button', { name: new RegExp(`^${option?.label}`) }));
  if (sent()) expect(sent()).toMatchObject({ optionId: option?.id });
  else expect(screen.getByRole('button', { name: 'Confirm' })).toBeDefined();
});

test('prisoners lie in the forest, and everyone reads whose they are', () => {
  const game = untilAsked((_, { state }) =>
    Object.values(state.camps ?? {}).some((here) => (here[1] ?? 0) > 0),
  );
  for (const viewer of [0, 1]) {
    show(roomFor(game, viewer));
    expect(document.querySelector('[data-prisoner="1"]')).not.toBeNull();
    expect(document.body.textContent).toMatch(/Ben: \d warriors? held prisoner/);
  }
});

test('the acting Captain can be picked up apart from the Skunks', () => {
  const game = untilAsked((d) => d.kind === 'turn.action' && d.options.some((o) => o.action === 'move'));
  const move = decisionOf(game).options.find((o) => o.action === 'move');
  show(roomFor(game, 0));
  const captain = move?.subject?.type === 'piece' ? move.subject.name : '';
  expect(captain in CAPTAINS).toBe(true);
  expect(document.querySelector(`[data-grab="piece:warrior:${captain}:0"][data-champion]`)).not.toBeNull();
  expect(document.querySelector('[data-grab="warrior:0"]')).toBeNull();
});

test('whole games have words for every decision and everything that happens', () => {
  const kinds = new Set<string>();
  let all = '';
  for (let seed = 1; seed <= 8; seed++) {
    const game = playAtRandom(knavesGame(), seed, 500, (d) => kinds.add(d.kind));
    for (const viewer of [0, 1, null]) {
      const lines = texts(game, viewer);
      expect(lines.filter((x) => /undefined|null|knaves\b|\bc\d/.test(x))).toEqual([]);
      all += `${lines.join('\n')}\n`;
    }
  }
  for (const what of [
    'Ana placed 1 Skunk in ',
    ' in forest ',
    'Filch',
    'Ana took it easy',
    ' for prisoners.',
  ])
    expect(all).toContain(what);
  for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
});

test('Law 18.6.3: the log says whose warriors are free again', () => {
  const names = namesFor(knavesGame());
  const said = (count: number) =>
    sentences([{ type: 'warriorsCamped', seat: 1, name: 'warrior', forest: 'D', count }], names).map(
      (x) => x.text,
    );
  expect(said(-1)).toEqual([`1 of ${names.seat(1)}'s warriors in forest D is free again.`]);
  expect(said(-2)).toEqual([`2 of ${names.seat(1)}'s warriors in forest D are free again.`]);
});
