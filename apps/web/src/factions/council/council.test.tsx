import { type CouncilEvent, type Decision, getCard, type Session } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { decisionOf, namesFor, publicLog, realGame, roomFor } from '../../test/fixtures.ts';
import { playAtRandom } from '../../test/randomGame.ts';
import { Room } from '../../ui/Room.tsx';
import { council } from './index.ts';

/* The table with Ana as the Council, Ben as the Marquise and Cat as the Eyrie. */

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

const batGame = () => realGame(undefined, ['council', 'marquise', 'eyrie']);
/** Until this is asked, trying one game after another. */
function untilAsked(wanted: (d: Decision) => boolean): Session {
  for (let seed = 1; seed <= 30; seed++) {
    let found: Session | undefined;
    playAtRandom(batGame(), seed, 500, (d, game) => {
      if (wanted(d)) found ??= game;
    });
    if (found) return found;
  }
  throw new Error('that was never asked');
}
const board = (name: string) => within(screen.getAllByRole('group', { name })[0] as HTMLElement);

test('a card is chosen first, then what to do with it on the board', () => {
  const game = untilAsked((d) => d.kind === 'council.act' && d.options.some((o) => o.action === 'assemble'));
  show(roomFor(game, 0));
  fireEvent.click(board('Birdsong').getByRole('button', { name: 'Assemble' }));
  expect(sent()).toBeUndefined();
  expect(document.querySelector('[data-legal][data-drop^="clearing:"]')).not.toBeNull();
});

test('revealed cards lie on the board for everyone, and come back with a click', () => {
  const game = untilAsked((d) => d.kind === 'council.convene');
  const [option] = decisionOf(game).options;
  const name = option?.subject?.type === 'card' ? getCard(option.subject.card).name : '';
  show(roomFor(game, 1));
  expect(screen.getAllByRole('button', { name: /^Revealed/ }).length).toBeGreaterThan(0);
  show(roomFor(game, 0));
  const [card] = board('Revealed cards').getAllByRole('button', { name: new RegExp(name) });
  fireEvent.click(card as HTMLElement);
  expect(sent()).toMatchObject({ optionId: option?.id });
});

test('with a returned card, the hint names more than the board', () => {
  const game = untilAsked(
    (d) => d.kind === 'council.returned' && new Set(d.options.map((o) => o.action)).size >= 4,
  );
  show(roomFor(game, 0));
  expect(screen.getByText('Click anything with a violet edge.')).toBeTruthy();
});

test('whole games have words for every decision and everything that happens', () => {
  const kinds = new Set<string>();
  let all = '';
  for (let seed = 1; seed <= 8; seed++) {
    const game = playAtRandom(batGame(), seed, 500, (d) => kinds.add(d.kind));
    for (const viewer of [0, 1, null]) {
      const lines = texts(game, viewer);
      expect(lines.filter((x) => /undefined|null|council\b|loyalists|\bc\d/.test(x))).toEqual([]);
      all += `${lines.join('\n')}\n`;
    }
  }
  for (const what of [
    'Ana revealed ',
    'Ana placed a closed assembly in',
    'Ana turned over a closed assembly in',
    'Ana gained 1 Loyalist.',
    'Agitate: ',
  ])
    expect(all).toContain(what);
  for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
});

test('entreating and empowering are told', () => {
  const words = {
    seat: 'Ana',
    player: () => 'Ben',
    card: () => '',
    clearing: () => 'Fox 1',
  };
  const say = (e: CouncilEvent) => council.sentence(e, words);
  expect(say({ type: 'entreated', by: 1, at: 'c1' })).toBe(
    'Ben entreated Ana to close the assembly in Fox 1.',
  );
  expect(say({ type: 'empowered', at: 'c1', die: 3, removed: 1 })).toBe(
    'Ana rolled a 3 to empower the assembly in Fox 1: 1 warrior leaves it.',
  );
});
