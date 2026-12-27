import { type Session, STANDARD, setUp, startSession, viewFor } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FakeSocket } from '../test/fakeSocket.ts';
import { namesFor, act as play, realGame, roomFor } from '../test/fixtures.ts';
import { BattleTray } from './BattleTray.tsx';
import { Room } from './Room.tsx';

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollBy = () => {};
  FakeSocket.all = [];
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function show(room: RoomState) {
  render(<Room code={room.code} />);
  act(() => FakeSocket.last.accept());
  FakeSocket.last.readyState = FakeSocket.OPEN;
  act(() => FakeSocket.last.receive(room));
}
const sent = () => FakeSocket.last.sent.map((s) => JSON.parse(s)).filter((m) => m.type === 'intent');

/** The Marquise attack the Alliance's undefended base and sympathy in Fox 1, until the dice fall as wanted. */
function fight(done: (s: Session) => boolean): Session {
  for (let seed = 1; seed < 200; seed++) {
    const start = structuredClone(realGame(undefined, ['marquise', 'eyrie', 'alliance']));
    const place = start.state.board.c1;
    if (!place) throw new Error('no such clearing');
    place.buildings = [{ seat: 2, name: 'base-fox' }];
    place.tokens = [{ seat: 2, name: 'sympathy' }];
    start.state.rng = [seed, 2, 3, 4];
    // Recruiting first has the engine look at the map again.
    const s = play(play(play(start, 'recruit'), 'battle:c1:2'), 'decline');
    if (done(s)) return s;
  }
  throw new Error('no such battle');
}

test('hits are taken by clicking the pieces', () => {
  const s = fight((x) => x.state.pending[0]?.kind === 'battle.hits');
  show(roomFor(s, 2));
  const tray = within(screen.getByRole('region', { name: 'Battle' }));
  expect(tray.getByText('Hits').getAttribute('aria-current')).toBe('step');
  expect(tray.getByText('+1, you are defenseless')).toBeTruthy();
  const map = within(screen.getByRole('group', { name: 'Map' }));
  const piece = (name: RegExp) => map.getByRole('button', { name });
  fireEvent.click(piece(/Sympathy.*: takes a hit$/));
  expect(piece(/Sympathy.*: takes a hit$/).getAttribute('aria-pressed')).toBe('true');
  // The other one instead, because there is only one hit.
  fireEvent.click(piece(/base.*: takes a hit$/));
  expect(piece(/Sympathy.*: takes a hit$/).getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Take the hit' }));
  expect(sent()[0].intent).toMatchObject({ optionId: 'take', param: { '2:building:base-fox': 1 } });
});

test('a side that rolls no hits because of an ability says which (Law 14.2.5)', () => {
  const room = roomFor(
    fight((x) => x.state.pending[0]?.kind === 'battle.hits'),
    2,
  );
  const battle = room.view?.battle;
  if (!room.view || !battle) throw new Error('no battle');
  const most = { attacker: 0, defender: 0 };
  const looting = {
    ...battle,
    dice: null,
    rolls: null,
    hits: null,
    most,
    stoppedBy: { attacker: 'Looters' },
  };
  show({ ...room, view: { ...room.view, battle: looting } });
  const tray = within(screen.getByRole('region', { name: 'Battle' }));
  expect(tray.getByText('Looters: rolls no hits')).toBeTruthy();
  expect(tray.getByText('Rolls no hits')).toBeTruthy();
});

test('hirelings that fight without warriors say with what (Law 22.2)', () => {
  const table = { ...STANDARD, hirelings: ['exile', 'flotilla', 'spies'] };
  const game = startSession(setUp(['eyrie', 'alliance', 'marquise'], [1, 2, 3, 4], table));
  const { state } = game;
  // Both on their front, whichever was dealt as the demoted one.
  const [exile, flotilla] = state.hirelings ?? [];
  if (!exile || !flotilla) throw new Error('no hirelings');
  exile.id = 'exile';
  flotilla.id = 'flotilla';
  exile.state.items = [1, 2].map((n) => ({
    id: `club-${n}`,
    item: 'club',
    exhausted: n === 1,
    damaged: false,
  }));
  const view = viewFor(state, 0);
  const names = namesFor(game);
  const [a, b] = (view.hirelings ?? []).map((h) => h.seat);
  if (a === undefined || b === undefined) throw new Error('no hirelings');
  view.battle = {
    attacker: a,
    defender: b,
    ally: null,
    at: 'c1',
    stage: 'ambush',
    most: { attacker: 2, defender: 3 },
    sure: { attacker: [{ name: 'Commander', count: 1 }], defender: [] },
    dice: null,
    rolls: null,
    hits: null,
  };
  render(<BattleTray view={view} names={names} latest={null} isBrief={false} />);
  const tray = within(screen.getByRole('region', { name: 'Battle' }));
  expect(tray.getByText('2 items')).toBeTruthy();
  expect(tray.getAllByText('Up to 3 hits')).toHaveLength(2);
  expect(tray.getByText('1 from Commander')).toBeTruthy();
  expect(tray.queryByText(/warrior/)).toBeNull();
});

test('nobody else sees what can take the hits', () => {
  const s = fight((x) => x.state.pending[0]?.kind === 'battle.hits');
  show(roomFor(s, 0));
  expect(screen.queryAllByRole('button', { name: /takes a hit$/ })).toEqual([]);
});

test('how a battle went stays in sight until something else happens', () => {
  const s = play(
    fight((x) => x.state.pending[0]?.kind === 'battle.hits'),
    'take',
    { '2:building:base-fox': 1 },
  );
  show(roomFor(s, 1));
  const tray = within(screen.getByRole('region', { name: 'Battle that just ended' }));
  expect(tray.getByRole('heading').textContent).toBe('Ana attacked Cat in Fox 1');
  expect(tray.getByText('Lost the fox base')).toBeTruthy();
  expect(tray.getByText('+1, Cat is defenseless')).toBeTruthy();
  expect(tray.getAllByText(/^Deals \d hits?$/)).toHaveLength(2);
});

test('it takes a few lines only for whoever has to choose', () => {
  const s = play(
    fight((x) => x.state.pending[0]?.kind === 'battle.hits'),
    'take',
    { '2:building:base-fox': 1 },
  );
  show(roomFor(s, 0));
  const tray = screen.getByRole('region', { name: 'Battle that just ended' });
  expect(tray.textContent).toMatch(
    /^You attacked Cat in Fox 1You dealt \d hits? and lost nothing\.Cat dealt 0 hits and lost the fox base\.$/,
  );
});

test('the dice lie on the map too, in the colours of their players', () => {
  const s = fight((x) => x.state.pending[0]?.kind === 'battle.hits');
  show(roomFor(s, 0));
  const dice = document.querySelector('[data-dice]');
  const { rolls } = roomFor(s, 0).view?.battle ?? {};
  expect(dice?.textContent).toBe(`${rolls?.attacker.rolled}${rolls?.defender.rolled}`);
  expect(dice?.innerHTML).toMatch(/player-orange.*player-green/s);
});

test('without an ambush card, the defender reads first why they are asked', () => {
  const start = structuredClone(realGame());
  const place = start.state.board.c1;
  if (!place) throw new Error('no such clearing');
  place.warriors[1] = 2;
  start.state.hands[1] = ['armorers-bird-1'];
  const s = play(play(start, 'recruit'), 'battle:c1:1');
  expect(s.state.pending[0]?.options.map((o) => o.action)).toEqual(['decline']);
  show(roomFor(s, 1));
  const asked = screen.getByRole('region', { name: 'Your actions' }).textContent ?? '';
  expect(asked).toContain('so that nobody can tell');
  expect(asked.indexOf('so that nobody can tell')).toBeLessThan(asked.indexOf('No ambush'));
});

test('an ambush is named until the battle is over, with what it did', () => {
  const start = structuredClone(realGame());
  const place = start.state.board.c1;
  if (!place) throw new Error('no such clearing');
  place.warriors[1] = 2;
  start.state.hands[0] = ['ambush-fox-1'];
  start.state.hands[1] = ['ambush-bird-1'];
  const asked = play(play(play(start, 'recruit'), 'battle:c1:1'), 'ambush:ambush-bird-1');
  const told = (s: Session, seat: number) => {
    show(roomFor(s, seat));
    const text = screen.getByRole('region', { name: /^Battle/ }).textContent;
    cleanup();
    return text;
  };
  expect(told(asked, 0)).toContain('Ben played an ambush: 2 hits');
  expect(told(play(asked, 'ambush:ambush-fox-1'), 1)).toContain('You played an ambush, but Ana cancelled it');
  expect(told(play(asked, 'ambush:ambush-fox-1'), 0)).toContain('Ben played an ambush, but you cancelled it');
  expect(told(play(asked, 'decline'), 0)).toContain('Ben played an ambush: 2 hits');
});

test('after an ambush, saving warriors is asked below a few lines', () => {
  const start = structuredClone(realGame());
  const place = start.state.board.c1;
  if (!place) throw new Error('no such clearing');
  place.warriors = { 0: 4, 1: 2 };
  start.state.hands[1] = ['ambush-bird-1'];
  const hit = play(play(play(play(start, 'recruit'), 'battle:c1:1'), 'ambush:ambush-bird-1'), 'decline');
  expect(hit.state.pending[0]?.kind).toBe('marquise.hospitals');
  show(roomFor(hit, 0));
  expect(screen.getByRole('region', { name: 'Battle' }).textContent).toBe(
    'You attack Ben in Fox 1Ben played an ambush: 2 hits.You lost 2 warriors.',
  );
});
