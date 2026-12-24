import type { CardId, GameState, Session } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { act, decisionOf, namesFor, publicLog, realGame, roomFor } from '../../test/fixtures.ts';
import { playAtRandom } from '../../test/randomGame.ts';
import { Room } from '../../ui/Room.tsx';

/* The table with Ana as the Duchy, Ben as the Marquise and Cat as the Eyrie. */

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
const texts = (s: Session, viewer: number | null) =>
  groupLog(publicLog(s, viewer), namesFor(s)).flatMap((g) => g.lines.map((l) => l.text));

const HAND: CardId[] = [
  'anvil-fox-1',
  'cobbler-rabbit-1',
  'foxfolk-steel-fox-1',
  'root-tea-mouse-1',
  'stand-and-deliver-fox-1',
];
const duchyGame = () =>
  realGame(
    (s: GameState) => {
      s.deck = [...s.deck, ...s.hands.flat()].filter((card) => !HAND.includes(card));
      s.hands = s.hands.map((_, seat) => (seat === 0 ? [...HAND] : s.deck.splice(0, 3)));
    },
    ['duchy', 'marquise', 'eyrie'],
  );
/** Ana's first Daylight. Everybody else ends their turns at once. */
function daylight(): Session {
  let game = duchyGame();
  for (let i = 0; i < 60; i++) {
    const d = decisionOf(game);
    if (d.seat === 0 && d.kind === 'turn.action' && game.state.turn.phase === 'daylight') return game;
    game = act(game, (d.options.find((o) => o.action === 'end') ?? d.options[0])?.id ?? '');
  }
  throw new Error('the Duchy never got a turn');
}
const burrow = () => screen.getByRole('button', { name: /^The Burrow/ });

test('everyone sees the Burrow, how many are there and what it is next to', () => {
  const game = daylight();
  for (const viewer of [0, 1]) {
    show(roomFor(game, viewer));
    const label = burrow().getAttribute('aria-label');
    expect(label).toMatch(/^The Burrow\. (you|Ana): 1 warrior\. Next to /i);
  }
});

test('without the Duchy there is no Burrow', () => {
  show(roomFor(realGame(), 0));
  expect(screen.getAllByRole('button', { name: /^Fox 1/ }).length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: /^The Burrow/ })).toBeNull();
});

test('a click on the Burrow offers what can be done with it', () => {
  show(roomFor(daylight(), 0));
  fireEvent.click(burrow());
  expect(document.body.textContent).toContain('Move from here');
});

describe('swaying', () => {
  const parliament = () => act(daylight(), 'end');
  const tile = (name: RegExp) => {
    const [box] = screen.getAllByRole('group', { name: 'Ministers' });
    return within(box as HTMLElement).getByRole('button', { name });
  };
  test('starts with a click on the minister, and no more cards of a suit than clearings fit', () => {
    const game = parliament();
    show(roomFor(game, 0));
    fireEvent.click(tile(/^Sway: Captain/));
    const option = decisionOf(game).options.find((o) => o.id === 'sway:captain');
    const { param } = option ?? {};
    if (param?.type !== 'subset') throw new Error('no cards to choose');
    const [limit] = (param.atMost ?? []).filter((x) => x.count === 1 && x.of.length > 1);
    if (!limit) throw new Error('the scene has no limit to test');
    const cards = () =>
      limit.of
        .map((id) => document.querySelector<HTMLElement>(`[data-card="card:${id}"]`))
        .filter((x) => x !== null);
    fireEvent.click(cards()[0] as HTMLElement);
    expect(sent()).toBeUndefined();
    fireEvent.click(cards()[1] as HTMLElement);
    expect(document.body.textContent).toMatch(
      /1 more to choose\. At most 1 \w+ card: you have pieces in 1 \w+ /,
    );
  });
  test('says why someone will not do', () => {
    show(roomFor(act(daylight(), 'end'), 0));
    expect(tile(/^Duchess of Mud .*, not swayed$/).getAttribute('aria-disabled')).toBe('true');
    expect(document.body.textContent).toContain('It takes 4 cards');
  });
});

test('the Banker takes any number of cards of one suit, birds included', () => {
  const hand: CardId[] = ['anvil-fox-1', 'foxfolk-steel-fox-1', 'sappers-bird-1', 'root-tea-mouse-1'];
  const game = daylight();
  game.state.hands[0] = [...hand];
  (game.state.seats[0]?.own as { swayed: string[] }).swayed = ['banker'];
  const asked = act(act(game, 'end'), 'minister:banker');
  show(roomFor(asked, 0));
  const card = (id: string) => document.querySelector(`[data-card="card:${id}"]`) as HTMLElement;
  const send = () =>
    screen.getAllByRole('button', { name: 'Spend cards of one suit' })[0] as HTMLButtonElement;
  expect(send().disabled).toBe(true);
  fireEvent.click(card('anvil-fox-1'));
  fireEvent.click(card('root-tea-mouse-1'));
  expect(document.body.textContent).toContain('1 chosen.');
  fireEvent.click(card('sappers-bird-1'));
  fireEvent.click(send());
  expect(sent()).toMatchObject({ optionId: 'bank', param: ['anvil-fox-1', 'sappers-bird-1'] });
});

describe('the log', () => {
  test('whole games have words for every decision and everything that happens', () => {
    const kinds = new Set<string>();
    let all = '';
    for (let seed = 1; seed <= 6; seed++) {
      const game = playAtRandom(duchyGame(), seed, 500, (d) => kinds.add(d.kind));
      for (const viewer of [0, 1, null]) {
        const lines = texts(game, viewer);
        expect(lines.filter((x) => /undefined|null|duchy|burrow|\bc\d/.test(x))).toEqual([]);
        all += `${lines.join('\n')}\n`;
      }
    }
    for (const what of [
      'in the Burrow.',
      'from the Burrow to',
      'Dig: Ana',
      'Ana swayed the ',
      'crown and all.',
      'Ana revealed ',
    ])
      expect(all).toContain(what);
    for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
  });
});
