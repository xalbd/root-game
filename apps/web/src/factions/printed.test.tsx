import { setUp, startSession } from '@root/engine';
import { act as change, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FakeSocket } from '../test/fakeSocket.ts';
import { decisionOf, roomFor } from '../test/fixtures.ts';
import { playAtRandom } from '../test/randomGame.ts';
import { Room } from '../ui/Room.tsx';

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

/** Said by their names alone. */
const CLEAR = /^(Move|Battle|Go (on )?to .*|End turn)$/;
/** Said by the words right beside or in them, which are printed all the time. */
const BESIDE: Record<string, RegExp> = {
  eyrie: /^(Recruit|Move|Battle|Build)in a|^(Recruit|Move|Battle|Build)from a/,
  keepers: /^(Shift a card|Delve|Recover)$/,
  council: /^(Reveal|or draw \d)$/,
  diaspora: /^Retaliate$/,
};

test.each([
  'marquise',
  'eyrie',
  'alliance',
  'vagabond',
  'cult',
  'riverfolk',
  'duchy',
  'corvid',
  'hundreds',
  'keepers',
  'council',
  'diaspora',
  'knaves',
])('the board of %s says what every action on it does, without pointing at it', (faction) => {
  const other = faction === 'eyrie' ? 'marquise' : 'eyrie';
  let game = startSession(setUp([faction, other], [1, 2, 3, 4]));
  for (let i = 0; i < 60 && decisionOf(game).kind !== 'turn.action'; i++) game = playAtRandom(game, i, 1);
  const room = roomFor(game, 0);
  render(<Room code={room.code} />);
  change(() => FakeSocket.last.accept());
  FakeSocket.last.readyState = FakeSocket.OPEN;
  change(() => FakeSocket.last.receive(room));
  const actions = [...document.querySelectorAll('[data-own-board] .board-action')];
  expect(actions.length).toBeGreaterThan(3);
  const silent = actions.filter((x) => !x.querySelector('.board-brief')).map((x) => x.textContent?.trim());
  expect(silent.filter((x) => x && !CLEAR.test(x) && !BESIDE[faction]?.test(x))).toEqual([]);
});
