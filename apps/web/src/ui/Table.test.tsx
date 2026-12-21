import type { RoomState } from '@root/protocol';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FakeSocket } from '../test/fakeSocket.ts';
import { newGame, act as play, roomFor } from '../test/fixtures.ts';
import { Room } from './Room.tsx';

/* The whole room screen, with the test as the server. */

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  Element.prototype.scrollTo = () => {};
  FakeSocket.all = [];
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const serve = (message: unknown) => act(() => FakeSocket.last.receive(message));
function show(room: RoomState) {
  render(<Room code={room.code} />);
  act(() => FakeSocket.last.accept());
  FakeSocket.last.readyState = FakeSocket.OPEN;
  serve(room);
}
const sent = () => FakeSocket.last.sent.map((s) => JSON.parse(s)).filter((m) => m.type !== 'hello');
const banner = () => screen.getByRole('region', { name: 'Whose turn it is' }).textContent;
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));

const attacked = play(newGame(2), 'battle:mid:1');

describe('the banner', () => {
  test('on your turn', () => {
    show(roomFor(newGame(2), 0));
    expect(banner()).toContain('Your turn');
    expect(document.title).toBe('▶ Your turn · Root');
  });
  test("on someone else's turn", () => {
    show(roomFor(newGame(2), 1));
    expect(banner()).toContain("Ana's turn");
    expect(banner()).toContain('Waiting on Ana: choosing an action');
    expect(document.title).toBe('Waiting on Ana · Root');
  });
  test('when you must answer an attack', () => {
    show(roomFor(attacked, 1));
    expect(banner()).toContain('Your decision');
    expect(document.title).toMatch(/^▶/);
  });
  test('says the same about an ambush whatever the defender holds', () => {
    const holding = (hand: string[]) =>
      play(
        newGame(2, (s) => {
          s.hands[1] = hand;
        }),
        'battle:mid:1',
      );
    const texts = [['ambush-mouse-1'], ['plain-fox-1']].map((hand) => {
      show(roomFor(holding(hand), 0));
      const text = document.querySelector('main, .table-grid')?.textContent;
      cleanup();
      return text;
    });
    expect(texts[0]).toContain('Waiting on Ben: deciding whether to ambush');
    expect(texts[0]).toBe(texts[1]);
  });
});

describe('choosing', () => {
  test('move by clicking the board, then send one intent and wait', () => {
    const game = newGame(2);
    show(roomFor(game, 0));
    click('Move');
    click(/^North-west \(fox\)\. .*you can choose this/);
    click(/^South-west \(rabbit\)\. .*you can choose this/);
    click('More');
    click('Move 2 warriors from North-west (fox) to South-west (rabbit)');
    const intent = { decisionId: '0.0', expectedVersion: 0, optionId: 'move:nw:sw', param: 2 };
    expect(sent()).toEqual([{ type: 'intent', intent }]);

    expect(button('End turn').matches(':disabled')).toBe(true);
    click('Draw a card');
    expect(sent()).toHaveLength(1);

    serve({ type: 'error', error: 'refused', detail: 'stale' });
    expect(screen.getByRole('alert').textContent).toContain('The game changed just before you chose');
    expect(button('End turn').matches(':disabled')).toBe(false);
  });

  test('move without the board', () => {
    show(roomFor(newGame(2), 0));
    click('Move');
    click('North-west (fox)');
    click('Middle (mouse)');
    click(/^Move 1 warrior from/);
    expect(sent()[0].intent).toMatchObject({ optionId: 'move:nw:mid', param: 1 });
  });

  test('impossible actions are shown, disabled, with the reason', () => {
    const alone = newGame(2, (s) => {
      s.warriors.mid = { 0: 2 };
    });
    show(roomFor(alone, 0));
    expect(button('Battle').disabled).toBe(true);
    expect(screen.getByText(/You share no clearing with an enemy/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Law 4.3' })).toBeTruthy();
  });

  test('buttons keep their order when an action stops being possible', () => {
    const labels = () =>
      [...document.querySelectorAll('fieldset button')].map((b) => b.textContent?.split(' ')[0]);
    show(roomFor(newGame(2), 0));
    const before = labels();
    let game = newGame(2);
    for (let i = 0; i < 3; i++) game = play(game, 'recruit');
    serve(roomFor(game, 0));
    expect(before).toEqual(['Move', 'Battle', 'Recruit', 'Draw', 'End']);
    expect(labels()).toEqual(before);
  });

  test('the defender sees the place, both sides and a way to decline', () => {
    show(roomFor(attacked, 1));
    expect(screen.getByRole('heading', { name: 'Battle in Middle (mouse)' })).toBeTruthy();
    expect(screen.getByText('Attacker').nextSibling?.textContent).toBe('Ana: 2 warriors');
    expect(screen.getByText('Defender').nextSibling?.textContent).toBe('Ben (you): 2 warriors');
    click('No ambush');
    expect(sent()[0].intent).toMatchObject({ optionId: 'decline' });
  });

  test('nothing can be chosen while disconnected', () => {
    show(roomFor(newGame(2), 0));
    act(() => FakeSocket.last.drop());
    expect(screen.getByText('Connection lost. Trying again…')).toBeTruthy();
    expect(button('End turn').matches(':disabled')).toBe(true);
  });
});

describe('undo', () => {
  const request = { id: 3, by: 0, approvals: [2] };
  const asked = (viewer: number): RoomState => {
    const room = roomFor(newGame(3), viewer);
    return { ...room, undo: { ...room.undo, request } };
  };
  test('others can agree or decline', () => {
    show(asked(1));
    expect(screen.getByText(/Agreed: Cat\. Still to answer: Ben\./)).toBeTruthy();
    click('Agree to undo');
    expect(sent()).toEqual([{ type: 'answerUndo', requestId: 3, approve: true }]);
  });
  test('the player who asked can only withdraw', () => {
    show(asked(0));
    expect(screen.queryByRole('button', { name: 'Agree to undo' })).toBeNull();
    click('Withdraw');
    expect(sent()).toEqual([{ type: 'answerUndo', requestId: 3, approve: false }]);
  });
});

describe('arriving', () => {
  const lobby: RoomState = {
    type: 'state',
    code: 'BCDFGH',
    status: 'lobby',
    players: [{ id: 1, name: 'Ana', seat: null, connected: true }],
    you: null,
    version: 0,
    view: null,
    log: { from: 0, entries: [] },
    undo: { mode: 'none', request: null },
  };
  test('a room link offers to join or watch, and does neither by itself', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    show(lobby);
    expect(screen.getByLabelText(/Your name/)).toBeTruthy();
    expect(button('Just watch')).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
    expect(sent()).toEqual([]);
  });
  test('a spectator has to choose to watch a game that has started', () => {
    show(roomFor(newGame(2), null));
    expect(screen.queryByRole('region', { name: 'Whose turn it is' })).toBeNull();
    click('Watch');
    expect(banner()).toContain('Waiting on Ana');
    expect(screen.queryByRole('button', { name: /undo/i })).toBeNull();
  });
});
