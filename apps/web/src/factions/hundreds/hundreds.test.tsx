import type { HundredsSummary, Session } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { act, decisionOf, namesFor, publicLog, realGame, roomFor } from '../../test/fixtures.ts';
import { playAtRandom } from '../../test/randomGame.ts';
import { Room } from '../../ui/Room.tsx';

/* The table with Ana as the Hundreds, Ben as the Marquise and Cat as the Eyrie. */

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

const ratGame = () => realGame(undefined, ['hundreds', 'marquise', 'eyrie']);
/** Until Ana is asked this. Whoever can end something does. */
function until(kind: string): Session {
  let game = ratGame();
  for (let i = 0; i < 80; i++) {
    const d = decisionOf(game);
    if (d.seat === 0 && d.kind === kind) return game;
    game = act(game, (d.options.find((o) => o.action === 'end') ?? d.options[0])?.id ?? '');
  }
  throw new Error(`Ana was never asked ${kind}`);
}
const board = (name: string) => within(screen.getAllByRole('group', { name })[0] as HTMLElement);

test('a mood is chosen among the cards on the board', () => {
  show(roomFor(until('hundreds.mood'), 0));
  // The one they had can't be chosen again (Law 14.4.4).
  expect(board('Choose a mood').queryByRole('button', { name: /^Stubborn/ })).toBeNull();
  fireEvent.click(board('Choose a mood').getByRole('button', { name: /^Wrathful/ }));
  expect(sent()).toMatchObject({ optionId: 'wrathful' });
});

test('a step of Daylight says how much is left of it, what is to come, or that it is over', () => {
  const room = roomFor(until('turn.action'), 0);
  const summary = room.view?.seats[0]?.summary as HundredsSummary;
  const daylight = () => screen.getAllByLabelText('Daylight').at(-1)?.textContent;
  summary.mood = 'rowdy';
  summary.day = { step: 'command', left: 1 };
  show(room);
  expect(daylight()).toMatch(/Command1 left.*Advanceup to 1/);
  summary.day = { step: 'prowess', left: 1 };
  show(room);
  expect(daylight()).toMatch(/Commanddone.*Advance1 left/);
  // The other way round.
  summary.mood = 'grandiose';
  summary.day = { step: 'command', left: 1 };
  show(room);
  expect(daylight()).toMatch(/Command1 left.*Advancedone|Advancedone.*Command1 left/);
});

test('the warlord can be picked up apart from the others', () => {
  const game = until('turn.action');
  const at = game.state.seats[0]?.champions?.warlord;
  const from = `clearing:${at?.at === 'clearing' && at.clearing}`;
  show(roomFor(game, 0));
  const held = [...document.querySelectorAll(`[data-grab][data-from="${from}"]`)];
  expect(held.map((x) => x.getAttribute('data-grab'))).toEqual(
    expect.arrayContaining(['warrior:0', 'piece:warrior:warlord:0']),
  );
});

test('whole games have words for every decision and everything that happens', () => {
  const kinds = new Set<string>();
  let all = '';
  for (let seed = 1; seed <= 8; seed++) {
    const game = playAtRandom(ratGame(), seed, 500, (d) => kinds.add(d.kind));
    for (const viewer of [0, 1, null]) {
      const lines = texts(game, viewer);
      expect(lines.filter((x) => /undefined|null|hundreds|\bc\d/.test(x))).toEqual([]);
      all += `${lines.join('\n')}\n`;
    }
  }
  for (const what of [
    "Ana's warlord is ",
    'The mob die showed a ',
    'placed a mob in',
    'the warlord',
    'came to loot',
  ])
    expect(all).toContain(what);
  for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
});
