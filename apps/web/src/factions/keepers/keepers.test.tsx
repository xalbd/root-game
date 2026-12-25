import type { Option, Session } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { subjectName } from '../../lib/choiceText.ts';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { act, decisionOf, namesFor, publicLog, realGame, roomFor } from '../../test/fixtures.ts';
import { playAtRandom } from '../../test/randomGame.ts';
import { Room } from '../../ui/Room.tsx';

/* The table with Ana as the Keepers, Ben as the Marquise and Cat as the Eyrie. */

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

const badgerGame = () => realGame(undefined, ['keepers', 'marquise', 'eyrie']);
/** Until Ana could do something like this, trying one game after another. */
function untilOffered(wanted: (o: Option) => boolean): Session {
  for (let seed = 1; seed <= 30; seed++) {
    let found: Session | undefined;
    playAtRandom(badgerGame(), seed, 300, (d, game) => {
      if (d.seat === 0 && d.options.some(wanted)) found ??= game;
    });
    if (found) return found;
  }
  throw new Error('that was never offered');
}
const board = (name: string) => within(screen.getAllByRole('group', { name })[0] as HTMLElement);

test('everyone sees which relics lie in which forest', () => {
  const game = act(badgerGame(), decisionOf(badgerGame()).options[0]?.id ?? '');
  for (const viewer of [0, 1]) {
    show(roomFor(game, viewer));
    const words = [...document.querySelectorAll('.forest > title')].map((x) => x.textContent).join(' ');
    expect(words).toMatch(/a figure|a tablet|jewelry/);
    expect(words).not.toMatch(/worth/);
  }
});

test('no two waystations to choose from have the same name', () => {
  const game = untilOffered((o) => o.action === 'encamp');
  const pieces = Map.groupBy(
    decisionOf(game).options.flatMap((o) => (o.action === 'encamp' && o.subject ? [o.subject] : [])),
    (subject) => JSON.stringify(subject),
  );
  const names = [...pieces.values()].map(([subject]) => subject && subjectName(subject, namesFor(game)));
  expect(names.length).toBeGreaterThan(1);
  expect(new Set(names).size).toBe(names.length);
  expect(names[0]).toMatch(/^Waystation for .* on the other side\)$/);
});

test('a relic is delved by a click on it', () => {
  const game = untilOffered((o) => o.action === 'delve');
  show(roomFor(game, 0));
  if (decisionOf(game).kind === 'turn.action')
    fireEvent.click(board('Retinue').getByRole('button', { name: 'Delve' }));
  expect(document.querySelector('[data-pick-piece], [data-on-the-spot]')).not.toBeNull();
  const ring = document.querySelector('[data-pick-piece]');
  if (ring) fireEvent.click(ring);
  expect(document.body.textContent).toMatch(/[Dd]elve/);
});

test('a card shifts to the column that is clicked after it', () => {
  const game = untilOffered((o) => o.id.startsWith('shift:move:') && o.id.endsWith(':retainer'));
  show(roomFor(game, 0));
  const [retainer] = board('Retinue').getAllByRole('button', { name: /^Retainer.*Faithful Retainer/ });
  fireEvent.click(retainer as HTMLElement);
  expect(sent()).toBeUndefined();
  fireEvent.click(board('Retinue').getByRole('button', { name: 'Move, recover' }));
  expect(sent()).toMatchObject({ optionId: 'shift:move:recover:retainer' });
});

test('whole games have words for every decision and everything that happens', () => {
  const kinds = new Set<string>();
  let all = '';
  for (let seed = 1; seed <= 8; seed++) {
    const game = playAtRandom(badgerGame(), seed, 500, (d) => kinds.add(d.kind));
    for (const viewer of [0, 1, null]) {
      const lines = texts(game, viewer);
      expect(
        lines.filter((x) => /undefined|null|keepers|way-|(figure|tablet|jewelry)-\d|\bc\d/.test(x)),
      ).toEqual([]);
      all += `${lines.join('\n')}\n`;
    }
  }
  for (const what of [
    'relics in the forests.',
    'Ana placed a waystation for',
    'Ana used a Faithful Retainer to move.',
    'turned over a',
    'Ana lost a Faithful Retainer',
    'Ana recovered ',
  ])
    expect(all).toContain(what);
  for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
});
