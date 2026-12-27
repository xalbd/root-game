import { CLOSE_REPLACED, type RoomState } from '@root/protocol';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { showAllChoices } from '../lib/allChoices.ts';
import { openWithin } from '../lib/details.ts';
import { useHeld } from '../lib/drag.ts';
import { gesture } from '../lib/store.ts';
import { FakeSocket } from '../test/fakeSocket.ts';
import { allianceGame, decisionOf, newGame, act as play, realGame, roomFor } from '../test/fixtures.ts';
import { Room } from './Room.tsx';

/* The whole room screen, with the test as the server. */

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollBy = () => {};
  FakeSocket.all = [];
  showAllChoices(true);
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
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
/** In the list of buttons, not on the player's board, which has some of the same. */
const button = (name: string | RegExp) =>
  screen
    .getAllByRole<HTMLButtonElement>('button', { name })
    .find((b) => !b.closest('[data-board]')) as HTMLButtonElement;
const click = (name: string | RegExp) => fireEvent.click(button(name));

/** Ana can move from two places, so that she is asked which. */
const spread = () =>
  newGame(2, (s) => {
    s.board.c5 = { warriors: { 0: 1 }, buildings: [], tokens: [], ruin: null };
  });
const attacked = play(newGame(2), 'battle:c6:1');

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
  test('does not call someone back for an ambush that they declined in advance', () => {
    const told: string[] = [];
    vi.stubGlobal(
      'Notification',
      class {
        static permission = 'granted';
        constructor(title: string) {
          told.push(title);
        }
        close() {}
      },
    );
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    localStorage.setItem('root:notify', 'on');
    show(roomFor(newGame(2), 1));
    fireEvent.click(screen.getByRole('checkbox', { name: /^No ambushes until my next turn/ }));
    expect(sent()).toEqual([{ type: 'declineAmbushes', on: true }]);
    serve({ ...roomFor(attacked, 1), declinesAmbushes: true });
    expect(told).toEqual([]);
    serve(roomFor(attacked, 1));
    expect(told).toEqual(['Your decision']);
    localStorage.clear();
    vi.restoreAllMocks();
  });
  test('says that the game goes on when a question answers itself', () => {
    const asked = play(
      newGame(2, (s) => {
        s.hands[1] = ['anvil-fox-1'];
      }),
      'battle:c6:1',
    );
    show({ ...roomFor(asked, 1), goesOn: true });
    expect(
      screen.getAllByText(/^You have no ambush card .*suit\. The game goes on\.$/).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'No ambush' })).toBeNull();
  });
  test('says the same about an ambush whatever the defender holds', () => {
    const holding = (hand: string[]) =>
      play(
        newGame(2, (s) => {
          s.hands[1] = hand;
        }),
        'battle:c6:1',
      );
    const texts = [['ambush-fox-1'], ['anvil-fox-1']].map((hand) => {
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
    const game = spread();
    show(roomFor(game, 0));
    click('Move');
    click(/^Fox 1 \(top left\)\. .*you can choose this/);
    click(/^Rabbit 4 \(upper middle\)\. .*you can choose this/);
    click('Move 2 warriors from Fox 1 (top left) to Rabbit 4 (upper middle)');
    const intent = { decisionId: '0.0', optionId: 'move:c1:c4', param: 2 };
    expect(sent()).toEqual([{ type: 'intent', intent }]);

    expect(button('End turn').matches(':disabled')).toBe(true);
    click('Draw a card');
    expect(sent()).toHaveLength(1);

    serve(roomFor(game, 0));
    serve({ type: 'error', error: 'refused', detail: 'stale' });
    expect(screen.getByRole('alert').textContent).toContain('The game changed just before you chose');
    expect(button('End turn').matches(':disabled')).toBe(false);
  });

  test('move without the board', () => {
    show(roomFor(spread(), 0));
    click('Move');
    click('Fox 1 (top left)');
    click('Mouse 5 (left)');
    click(/^Move 1 warrior from/);
    expect(sent()[0].intent).toMatchObject({ optionId: 'move:c1:c5', param: 1 });
  });

  test('impossible actions are shown, disabled, with the reason', () => {
    const alone = newGame(2, (s) => {
      s.board.c6 = { warriors: { 0: 2 }, buildings: [], tokens: [], ruin: null };
    });
    show(roomFor(alone, 0));
    expect(button('Battle').disabled).toBe(true);
    expect(screen.getAllByText(/You share no clearing with an enemy/)[0]?.textContent).toContain('Law 4.3');
  });

  test('a click that is no use leaves them as they were, and says so', () => {
    const alone = newGame(2, (s) => {
      s.board.c6 = { warriors: { 0: 2 }, buildings: [], tokens: [], ruin: null };
    });
    show(roomFor(alone, 0));
    const labels = () => [...document.querySelectorAll('fieldset button')].map((b) => b.textContent);
    const before = labels();
    act(() => gesture({ type: 'thing', thing: 'clearing:c12' }));
    screen.getByText(/can't be chosen now/);
    expect(labels()).toEqual(before);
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

  test('a card says what it is, what it does and what it costs, and opens in full', () => {
    const hand = ['stand-and-deliver-fox-1', 'root-tea-mouse-1', 'royal-claim-bird-1', 'ambush-bird-1'];
    const game = newGame(2, (s) => {
      s.hands[0] = hand;
    });
    show(roomFor(game, 0));
    const mine = screen.getByRole('region', { name: 'Your hand' });
    const cards = [...mine.querySelectorAll('li')].map((li) =>
      li.textContent?.replace(', read the card', ''),
    );
    const claim = 'In Birdsong, may discard this to score one point per clearing you rule.';
    expect(cards).toEqual([
      'Fox: Stand and Deliver!Cost: 3 mouseOnce in Birdsong, you may take a random card from an enemy. If you do, they score one point.',
      'Mouse: Root TeaCost: mouseTea, 2 points',
      `Bird: Royal ClaimCost: 4 of any suit${claim}`,
      'Bird: Ambush!At start of battle, defender may play to deal two immediate hits, then discard. Cancel if attacker plays matching ambush.',
    ]);
    click(/Royal Claim/);
    expect(screen.getByRole('region', { name: 'Royal Claim' }).textContent).toContain(claim);
    expect(sent()).toEqual([]);
    click('Close');
    expect(screen.queryByRole('region', { name: 'Royal Claim' })).toBeNull();
  });

  test('the defender sees the place, both sides and a way to decline', () => {
    show(roomFor(attacked, 1));
    expect(screen.getByRole('heading', { name: /^Ana attacks \S+ in Fox 6$/ })).toBeTruthy();
    const tray = within(screen.getByRole('region', { name: 'Battle' }));
    expect(tray.getByText('Ana').parentElement?.textContent).toBe('Anaattacks: 2 warriorsUp to 2 hits');
    expect(tray.getByText('Ben (you)').parentElement?.textContent).toBe(
      'Ben (you)defends: 2 warriorsUp to 2 hits',
    );
    expect(tray.getByText('Ambush').getAttribute('aria-current')).toBe('step');
    click('No ambush');
    expect(sent()[0].intent).toMatchObject({ optionId: 'decline' });
  });

  test('a change that leaves your question open keeps what you were doing', () => {
    const game = spread();
    show(roomFor(game, 0));
    click('Move');
    click('Fox 1 (top left)');
    serve({ ...roomFor(game, 0), version: 1 });
    expect(
      screen.getByRole('heading', { name: 'Move from Fox 1 (top left) to which clearing?' }),
    ).toBeTruthy();
    serve(roomFor(play(game, 'recruit'), 0));
    expect(
      screen.queryByRole('heading', { name: 'Move from Fox 1 (top left) to which clearing?' }),
    ).toBeNull();
  });

  test('with the keyboard, arrows show where an army can go, and digits say how many', () => {
    show(roomFor(spread(), 0));
    click('Move');
    click('Fox 1 (top left)');
    const arrows = () => document.querySelectorAll('[data-arrow]').length;
    const going = () => document.querySelectorAll('[data-on]').length;
    expect(arrows()).toBeGreaterThan(1);
    const [place] = document.querySelectorAll<HTMLElement>('[data-legal][data-drop^="clearing:"]');
    if (!place) throw new Error('nowhere to go');
    const press = (key: string) => fireEvent.keyDown(place, { key });
    press('Tab');
    act(() => place.focus());
    const all = document.querySelectorAll('[data-amount]').length;
    expect(all).toBeGreaterThan(1);
    expect(going()).toBe(all);
    press('1');
    expect(going()).toBe(1);
    press('ArrowRight');
    press('-');
    expect(going()).toBe(1);
    // The numbers go first, and only then what was begun.
    press('Escape');
    expect(document.querySelector('[data-destination]')).toBeNull();
    expect(arrows()).toBeGreaterThan(1);
    press('Escape');
    expect(arrows()).toBe(0);

    click('Move');
    click('Fox 1 (top left)');
    press('Tab');
    act(() => place.blur());
    act(() => place.focus());
    press('1');
    press('Enter');
    expect(sent().at(-1)).toMatchObject({ type: 'intent', intent: { param: 1 } });
  });

  test('a click on what a lone warrior would do sends it there', () => {
    show(roomFor(spread(), 0));
    const at = { clientX: 1, clientY: 1, pointerId: 1, isPrimary: true, button: 0 };
    let under: Element | null = null;
    document.elementFromPoint = () => under;
    const press = (what: string) => {
      under = document.querySelector(what);
      if (!under) throw new Error(`there is no ${what}`);
      for (const type of ['pointerMove', 'pointerDown', 'pointerUp'] as const) fireEvent[type](under, at);
    };
    press('[data-grab^="warrior:"][data-from="clearing:c5"]');
    under = document.querySelector('[data-arrow]');
    if (!under) throw new Error('no arrow');
    fireEvent.pointerMove(under, at);
    expect(document.querySelector('[data-amount]')).toBeNull();
    press('[data-destination]');
    expect(sent().at(-1)).toMatchObject({ type: 'intent' });
  });

  /** Points at things of the page, which has no size here. */
  function pointer() {
    let under: Element | null = null;
    document.elementFromPoint = () => under;
    return (type: 'pointerMove' | 'pointerDown' | 'pointerUp', what: string, x = 1) => {
      under = document.querySelector(what);
      if (!under) throw new Error(`there is no ${what}`);
      fireEvent[type](under, { clientX: x, clientY: 1, pointerId: 1, isPrimary: true, button: 0 });
    };
  }
  function dropArmy(fire: ReturnType<typeof pointer>) {
    const army = '[data-grab^="warrior:"][data-from="clearing:c1"]';
    fire('pointerDown', army);
    fire('pointerMove', army, 50);
    fire('pointerMove', '[data-arrow]', 60);
    fire('pointerUp', '[data-arrow]', 60);
  }
  test('a dropped army waits for a number, and only the number sends it', () => {
    show(roomFor(spread(), 0));
    const fire = pointer();
    const moves = () => sent().filter(({ type }) => type === 'intent').length;
    const beside = () => document.querySelector('[data-destination]');
    dropArmy(fire);
    expect(moves()).toBe(0);
    expect(beside()?.textContent).toContain('How many go?');
    expect(document.querySelector('[data-on]')).toBeNull();
    // They stand where they were put, and everything asks the same.
    const putDown = () => document.querySelector('[data-put-down]');
    expect(putDown()?.textContent).toBe('?');
    expect(screen.getByRole('region', { name: 'Your actions' }).textContent).not.toContain('violet edge');
    // On the way to a number the pointer may cross anything.
    fire('pointerMove', 'main', 90);
    expect(beside()?.textContent).toContain('How many go?');
    // The bare table puts them back.
    fire('pointerDown', 'main', 90);
    fire('pointerUp', 'main', 90);
    expect(beside()).toBeNull();
    expect(putDown()).toBeNull();
    expect(moves()).toBe(0);
  });
  test('the line above keeps room for every number, so that none moves away from the mouse', () => {
    show(roomFor(spread(), 0));
    dropArmy(pointer());
    const rooms = [...document.querySelectorAll('[data-destination] [data-room]')];
    const texts = rooms.map((e) => e.getAttribute('data-room'));
    const numbers = document.querySelectorAll('[data-destination] [data-amount]');
    expect(texts).toHaveLength(numbers.length + 1);
    expect(texts).toContain('How many go?');
    expect(texts).toContain(`All ${numbers.length} go`);
  });
  test('a second click on the place takes back that they go there, and sends nothing', () => {
    show(roomFor(spread(), 0));
    const fire = pointer();
    dropArmy(fire);
    const place = `[data-drop="${useHeld.getState().held?.aim}"]`;
    fire('pointerDown', place, 60);
    fire('pointerUp', place, 60);
    expect(document.querySelector('[data-put-down], [data-destination]')).toBeNull();
    // They can still go anywhere, there too.
    expect(document.querySelector('[data-arrow]')).not.toBeNull();
    fire('pointerDown', place, 60);
    fire('pointerUp', place, 60);
    expect(document.querySelector('[data-put-down]')?.textContent).toBe('?');
    expect(sent().some(({ type }) => type === 'intent')).toBe(false);
  });
  test('Escape puts a dropped army back at once', () => {
    show(roomFor(spread(), 0));
    dropArmy(pointer());
    expect(document.querySelector('[data-put-down]')).not.toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(document.querySelector('[data-put-down], [data-destination]')).toBeNull();
    expect(useHeld.getState().held?.returning).toBe(true);
  });
  test('a number clicked after the drop sends that many', () => {
    show(roomFor(spread(), 0));
    const fire = pointer();
    dropArmy(fire);
    fire('pointerMove', '[data-amount="1"]', 70);
    expect(document.querySelector('[data-destination]')?.textContent).toContain('1 goes');
    fire('pointerDown', '[data-amount="1"]', 70);
    fire('pointerUp', '[data-amount="1"]', 70);
    expect(sent().at(-1)).toMatchObject({ type: 'intent', intent: { param: 1 } });
  });

  test('a game from other rules can be looked at, but nothing works', () => {
    const game = play(newGame(2), 'recruit');
    show({ ...roomFor(game, 0), readOnly: true });
    expect(screen.getByRole('alert').textContent).toContain('saved by a different version of the rules');
    for (const name of ['End turn', 'Move', 'Undo']) expect(button(name).matches(':disabled')).toBe(true);
    click(/^Fox 1 \(top left\)\./);
    expect(screen.queryByRole('heading', { name: /Fox 1/ })).toBeNull();
  });

  test('a tab that had to make room says so, and comes back only when asked', () => {
    show(roomFor(newGame(2), 0));
    act(() => FakeSocket.last.drop(CLOSE_REPLACED));
    expect(screen.getByRole('alert').textContent).toContain('open in too many tabs');
    expect(button('End turn').matches(':disabled')).toBe(true);
    expect(FakeSocket.all).toHaveLength(1);
    click('Reconnect');
    act(() => FakeSocket.last.accept());
    serve(roomFor(newGame(2), 0));
    expect(FakeSocket.all).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Reconnect' })).toBeNull();
    expect(button('End turn').matches(':disabled')).toBe(false);
  });

  test('nothing can be chosen while disconnected', () => {
    show(roomFor(newGame(2), 0));
    act(() => FakeSocket.last.drop());
    expect(screen.getByText('Connection lost. Trying again…')).toBeTruthy();
    expect(button('End turn').matches(':disabled')).toBe(true);
  });
});

describe('keyboard focus', () => {
  /** jsdom keeps the focus on a button that gets disabled. Browsers drop it, without any event. */
  function press(name: string | RegExp) {
    const pressed = button(name);
    pressed.focus();
    fireEvent.click(pressed);
    if (pressed.isConnected && pressed.matches(':disabled')) pressed.blur();
  }
  const focused = () => document.activeElement?.textContent;

  test('moves to the next question after a completed choice', () => {
    let game = spread();
    show(roomFor(game, 0));
    press(/^Recruit/);
    game = play(game, 'recruit');
    serve(roomFor(game, 0));
    expect(focused()).toBe('Choose an action (2 left)');

    press('Move');
    expect(focused()).toBe('Move from which clearing?');
    press('Fox 1 (top left)');
    press('Rabbit 4 (upper middle)');
    press(/^Move 1 warrior/);
    game = play(game, 'move:c1:c4', 1);
    serve(roomFor(game, 0));
    expect(focused()).toBe('Choose an action (1 left)');
  });
  test('waits in the panel until you are asked again, also in a battle', () => {
    show(roomFor(attacked, 1));
    press('No ambush');
    let game = play(attacked, 'decline');
    serve(roomFor(game, 1));
    expect(focused()).toBe('Nothing for you to do right now. Your turn comes after Ana.');
    while (game.state.turn.seat === 0) {
      game = play(game, game.state.pending[0]?.kind === 'turn.action' ? 'end' : 'decline');
    }
    serve(roomFor(game, 1));
    expect(focused()).toBe('Choose an action (3 left)');
  });
  test('comes back after a refusal', () => {
    show(roomFor(newGame(2), 0));
    press(/^Recruit/);
    serve({ type: 'error', error: 'refused', detail: 'stale' });
    expect(focused()).toBe('Choose an action (3 left)');
  });
  test('is never taken from elsewhere', () => {
    const game = newGame(2);
    show(roomFor(game, 1));
    const next = play(game, 'battle:c6:1');
    serve(roomFor(next, 1));
    expect(document.activeElement).toBe(document.body);

    press('No ambush');
    button('Options').focus();
    serve(roomFor(play(next, 'decline'), 1));
    expect(document.activeElement).toBe(button('Options'));

    serve(roomFor(next, 1));
    button('No ambush').focus();
    fireEvent.pointerDown(document.body);
    button('No ambush').blur();
    serve(roomFor(play(next, 'decline'), 1));
    expect(document.activeElement).toBe(document.body);
  });
});

describe('the map', () => {
  test('names every clearing, who is there and its slots', () => {
    show(roomFor(attacked, 1));
    const board = screen.getByRole('group', { name: 'Map' });
    const labels = [...board.querySelectorAll('[role=button]')].map((b) => b.getAttribute('aria-label'));
    expect(labels).toHaveLength(12);
    expect(labels[0]).toBe('Fox 1 (top left). Ana: 4 warriors. Ana rules. 1 building slot, 1 free');
    expect(labels[5]).toBe(
      'Fox 6 (centre left). Ana: 2 warriors. Ben: 2 warriors. no one rules. 2 building slots, 1 free, 1 under a ruin. battle here now',
    );
    // In the order of the numbers, so that tabbing through them is predictable.
    expect(labels.map((l) => l?.match(/ (\d+) /)?.[1])).toEqual(
      Array.from({ length: 12 }, (_, i) => String(i + 1)),
    );
  });
  test('says all of it in words too', () => {
    show(roomFor(newGame(3), 0));
    click('As text');
    const row = (table: string, name: string | RegExp) =>
      within(within(screen.getByRole('table', { name: table })).getByRole('row', { name }))
        .getAllByRole('cell')
        .map((c) => c.textContent);
    expect(row('Pieces in each clearing', /^Fox 6 /)).toEqual([
      '2 warriors',
      '2 warriors',
      '2 warriors',
      'No one',
    ]);
    expect(row('Pieces in each clearing', /^Rabbit 12 /)).toEqual(['–', '4 warriors', '–', 'Ben']);
    expect(row('What is where', /^Mouse 7 /)).toEqual(['3, 2 free, 1 under a ruin', '6, 8, 12', '4, 11']);
    expect(row('What is where', /^Fox 1 /)).toEqual(['1, 1 free', '2, 4, 5', 'none']);
    expect(row('Forests', /^D /)).toEqual(['5, 6, 9', '–']);
    click('As map');
    expect(screen.getByRole('group', { name: 'Map' })).toBeTruthy();
  });
});

describe('undo', () => {
  test('says which button was pressed, and at which version', () => {
    show(roomFor(play(newGame(2), 'recruit'), 0));
    click('Undo');
    serve(roomFor(play(newGame(2), 'draw'), 0));
    click('Ask to undo');
    expect(sent()).toEqual([
      { type: 'undo', expectedVersion: 1, mode: 'free' },
      { type: 'undo', expectedVersion: 1, mode: 'ask' },
    ]);
  });
  test('asks nobody when only bots play along', () => {
    const room = roomFor(play(newGame(2), 'draw'), 0);
    show({
      ...room,
      players: room.players.map((p) => ({ ...p, ...(p.seat !== 0 && { computer: true as const }) })),
    });
    click('Undo');
    expect(sent()).toEqual([{ type: 'undo', expectedVersion: 1, mode: 'ask' }]);
  });
  const request = { id: 3, by: 0, approvals: [2] };
  const asked = (viewer: number): RoomState => {
    const room = roomFor(newGame(3), viewer);
    return { ...room, undo: { ...room.undo, request } };
  };
  test('others can agree or decline', () => {
    show(asked(1));
    expect(screen.getByText(/Agreed: Cat\. Still to answer: you\./)).toBeTruthy();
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
    readOnly: false,
    players: [{ id: 1, name: 'Ana', seat: null, faction: null, connected: true }],
    you: null,
    version: 0,
    view: null,
    map: 'autumn',
    deckId: 'base',
    boxes: null,
    declinesAmbushes: false,
    log: { from: 0, entries: [] },
    undo: { mode: 'none', request: null },
    rejoin: { mine: null, toAnswer: [] },
    next: null,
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
    click('Just watch');
    expect(banner()).toContain('Waiting on Ana');
    expect(screen.queryByRole('button', { name: /undo/i })).toBeNull();
  });
  test('a finished or read-only game offers nobody to rejoin as', () => {
    const won = { ...gone(roomFor(newGame(2), null), 'Ana'), status: 'finished' as const };
    show(won);
    expect(screen.getByRole('heading', { name: 'This game is over' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Rejoin/ })).toBeNull();
    serve({ ...won, status: 'playing', readOnly: true });
    expect(screen.queryByRole('button', { name: /Rejoin/ })).toBeNull();
    click('Just watch');
    expect(screen.queryByRole('button', { name: /Rejoin/ })).toBeNull();
  });
});

const gone = (room: RoomState, ...names: string[]): RoomState => ({
  ...room,
  players: room.players.map((p) => ({ ...p, connected: !names.includes(p.name) })),
});

describe('rejoining', () => {
  const watcher = roomFor(newGame(3), null);
  const asking: RoomState = {
    ...gone(watcher, 'Ben'),
    rejoin: { mine: { id: 7, playerId: 2 }, toAnswer: [] },
  };
  const seated = (...toAnswer: RoomState['rejoin']['toAnswer']): RoomState => ({
    ...gone(roomFor(newGame(3), 0), 'Ben', 'Cat'),
    rejoin: { mine: null, toAnswer },
  });
  const prompt = () => screen.getByRole('region', { name: 'Request to rejoin' }).textContent;

  test('offers only players who are away', () => {
    show(gone(watcher, 'Ben'));
    expect(screen.getByRole('heading', { name: 'This game has already started' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Rejoin as' })).toBeTruthy();
    expect(button('Just watch')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Rejoin as/ }).map((b) => b.textContent)).toEqual(['Ben']);
    click('Rejoin as Ben');
    expect(sent()).toEqual([{ type: 'askToRejoin', playerId: 2 }]);
  });
  test('says so when nobody is away, and points to the personal link', () => {
    show(watcher);
    expect(
      screen.getByText(/Every player is connected, so there is nobody to rejoin as.*personal link/),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Rejoin as/ })).toBeNull();
  });
  test('players with the same name can be told apart', () => {
    show({
      ...gone(watcher, 'Ben', 'Cat'),
      players: watcher.players.map((p) => ({ ...p, name: 'Ben', connected: false })),
    });
    expect(button('Rejoin as Ben (Blue)')).toBeTruthy();
    expect(button('Rejoin as Ben (Green)')).toBeTruthy();
  });
  test('someone who is watching can go back to the choice', () => {
    show(gone(watcher, 'Ben'));
    click('Just watch');
    click('Rejoin as a player');
    expect(button('Rejoin as Ben')).toBeTruthy();
  });
  test('waiting can be cancelled, on both screens', () => {
    show(asking);
    const waiting = () => screen.getByRole('region', { name: 'Your request to rejoin' }).textContent;
    expect(waiting()).toContain('Waiting for another player to confirm');
    expect(waiting()).toContain(
      'You asked to rejoin as Ben. If they want to check, your request is number 7',
    );
    expect(screen.queryByRole('button', { name: 'Rejoin as Ben' })).toBeNull();
    click('Just watch');
    expect(banner()).toContain('Waiting on Ana');
    expect(waiting()).toContain('Waiting for another player to confirm');
    expect(screen.queryByRole('button', { name: 'Rejoin as a player' })).toBeNull();
    click('Cancel request');
    expect(sent()).toEqual([{ type: 'cancelRejoin' }]);
  });
  test('the others are warned before they say yes, and can play on', () => {
    show(seated({ id: 7, playerId: 2 }));
    expect(prompt()).toContain(
      "Someone wants to rejoin as Ben.Only agree if you know it's Ben: they will see Ben's hand.",
    );
    expect(prompt()).not.toContain('This is request');
    expect(button('End turn').matches(':disabled')).toBe(false);
    click("Yes, that's Ben");
    serve(seated({ id: 7, playerId: 2 }));
    click('No');
    expect(sent()).toEqual([
      { type: 'answerRejoin', requestId: 7, approve: true },
      { type: 'answerRejoin', requestId: 7, approve: false },
    ]);
  });
  test('several requests are answered one by one, by number', () => {
    show(seated({ id: 7, playerId: 2 }, { id: 8, playerId: 2 }, { id: 9, playerId: 3 }));
    expect(prompt()).toContain(
      'This is request 7, and 2 more are waiting. Ask Ben for the number of theirs.',
    );
    serve(seated({ id: 9, playerId: 3 }));
    expect(prompt()).toContain('Someone wants to rejoin as Cat.');
  });
});

/** Beside the map it says more first, and from there it is laid out whole. */
const openBoard = (name: string) => {
  if (!screen.queryByRole('button', { name: 'Show the whole board' }))
    click(new RegExp(`^${name}, read more`));
  click('Show the whole board');
};

describe('a real game', () => {
  const panel = (name: RegExp) => screen.getByRole('button', { name }).closest('[data-seat]');

  test('shows where both factions stand', () => {
    show(roomFor(realGame(), 0));
    const marquise = panel(/^Ana.*open everything/);
    expect(marquise?.textContent).toContain('0 points of /30');
    expect(marquise?.textContent).toContain('3 actions left');
    const next = within(marquise as HTMLElement).getByRole('button', { name: /^Sawmill/ });
    expect(next.getAttribute('aria-label')).toBe('Sawmill: costs 1 wood, scores 1 point');
    const eyrie = panel(/^Ben, read more/);
    expect(eyrie?.textContent).toContain('LeaderDespot');
    expect(eyrie?.textContent).toContain('Roosts1 of 7');
    expect(eyrie?.textContent).toContain('Move: Loyal Vizier, a bird');
  });

  test('opens the whole board of a player beside the map', () => {
    show(roomFor(realGame(), 0));
    openBoard('Ben');
    const details = screen.getByRole('region', { name: 'Ben' });
    expect(details.textContent).toContain('Despot in charge');
    expect(document.activeElement?.textContent).toBe('Ben');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'Ben' })).toBeNull();
  });

  test('expands one board beside the map at a time, by a click anywhere on it', () => {
    show(roomFor(allianceGame([]), 0));
    const board = (name: string) => panel(new RegExp(`^${name}, read more`)) as HTMLElement;
    const expanded = () => [...document.querySelectorAll('[data-expanded]')];
    expect(board('Ben').textContent).not.toContain('Every Evening');
    fireEvent.click(within(board('Ben')).getByTitle('Cards in hand'));
    expect(expanded()).toEqual([board('Ben')]);
    expect(within(board('Ben')).getByRole('list', { name: 'Points' })).toBeTruthy();
    fireEvent.click(board('Cat'));
    expect(expanded()).toEqual([board('Cat')]);
    expect(board('Cat').textContent).toContain('Leaders left: Builder, Charismatic, Commander');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(expanded()).toEqual([]);
  });

  test("lays out another player's board, only to look at", () => {
    show(roomFor(realGame(), 0));
    openBoard('Ben');
    const board = within(screen.getByRole('region', { name: "Ben's board" }));
    expect(board.getByRole('group', { name: 'Decree' }).textContent).toContain('Loyal Vizier');
    // It is Ana's turn, and Ana can march and battle. That is not for this board to offer.
    expect(board.queryByRole('button', { name: /^(Craft|Move|Battle)/ })).toBeNull();
    expect(board.getByRole('button', { name: /^Roost 2/ })).toHaveProperty('disabled', true);
    expect(document.querySelector('[aria-label="Ben\'s board"] :is([data-drop], [data-grab])')).toBeNull();
    click("Close Ben's board");
    expect(screen.queryByRole('region', { name: "Ben's board" })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Ben' })).toBeNull();
  });

  test('closes what was open when the game ends, and lets it be opened again', () => {
    const room = roomFor(realGame(), 0);
    show(room);
    openBoard('Ben');
    const won = { ...room.view, winners: [0], decisions: [] };
    serve({ ...room, version: room.version + 1, status: 'finished', view: won });
    expect(screen.queryByRole('region', { name: "Ben's board" })).toBeNull();
    expect(screen.getByRole('button', { name: 'Play again' })).toBeTruthy();
    openBoard('Ben');
    expect(screen.getByRole('region', { name: "Ben's board" })).toBeTruthy();
  });

  test('keeps their board open while a card on it is read', () => {
    show(roomFor(realGame(), 1));
    openBoard('Ana');
    act(() => openWithin({ type: 'card', card: 'ambush-bird-1' }));
    expect(screen.getByRole('region', { name: "Ana's board" })).toBeTruthy();
  });

  test('asks before a turn is ended with actions left', () => {
    show(roomFor(realGame(), 0));
    click('End turn');
    expect(sent()).toEqual([]);
    expect(screen.getByText(/You have 3 actions left/)).toBeTruthy();
    click('End turn');
    expect(sent()[0].intent).toMatchObject({ optionId: 'end' });
  });

  test('says what a crafted card does when asking whether to use it', () => {
    showAllChoices(false);
    const room = roomFor(realGame(), 0);
    const [decision] = room.view?.decisions ?? [];
    const own = room.view?.seats[0];
    if (!decision || !own) throw new Error('nothing to decide');
    own.play = ['sappers-bird-1'];
    decision.kind = 'battle.effect';
    decision.prompt = 'Use an effect after the roll?';
    const action = 'use:sappers-bird-1';
    decision.options = [
      { id: `${action}:use`, action, label: 'Sappers: Discard it' },
      { id: 'done', action: 'done', label: 'Continue' },
    ];
    show(room);
    const actions = screen.getByRole('region', { name: 'Your actions' });
    expect(actions.textContent).toMatch(/Sappers: In battle as defender, may discard this/);
  });

  test('names the player that a button is about', () => {
    showAllChoices(false);
    const room = roomFor(realGame(), 0);
    const [decision] = room.view?.decisions ?? [];
    if (!decision) throw new Error('nothing to decide');
    decision.kind = 'vagabond.ally';
    decision.options = [
      { id: 'with:1', action: 'ally', label: 'Fight together with', target: 1 },
      { id: 'alone', action: 'alone', label: 'Fight alone' },
    ];
    show(room);
    expect(button('Fight together with Ben')).toBeTruthy();
  });

  test('warns of turmoil, and says what it costs', () => {
    let game = play(realGame(), 'end');
    const add = decisionOf(game).options.find((o) => o.action === 'addToDecree');
    game = play(game, add?.id ?? '');
    const room = roomFor(game, 1);
    const [decision] = room.view?.decisions ?? [];
    if (!decision) throw new Error('nothing to decide');
    decision.options = [{ id: 't', action: 'turmoil', label: 'Fall into turmoil', causesTurmoil: true }];
    show(room);
    expect(screen.getByText(/^Turmoil: you lose no points, your Decree is emptied/)).toBeTruthy();
    click('Fall into turmoil');
    expect(sent()[0].intent).toMatchObject({ optionId: 't' });
  });
});

describe('the lobby', () => {
  const lobby = (you: number | null, ...factions: (string | null)[]): RoomState => ({
    type: 'state',
    code: 'BCDFGH',
    status: 'lobby',
    readOnly: false,
    players: factions.map((faction, i) => ({
      id: i + 1,
      name: ['Ana', 'Ben'][i] ?? '',
      seat: null,
      faction,
      connected: true,
    })),
    you,
    version: 0,
    view: null,
    map: 'autumn',
    deckId: 'base',
    boxes: null,
    declinesAmbushes: false,
    log: { from: 0, entries: [] },
    undo: { mode: 'none', request: null },
    rejoin: { mine: null, toAnswer: [] },
    next: null,
  });
  test('offers every faction that is free, and says who has the others', () => {
    show(lobby(1, null, 'eyrie'));
    expect(screen.getByRole('heading', { name: 'Choose your faction' })).toBeTruthy();
    expect(screen.getByText('Ben plays this')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Play Eyrie Dynasties' })).toBeNull();
    expect(button('Start the game').disabled).toBe(true);
    expect(screen.getByText('Waiting for Ana to choose a faction.')).toBeTruthy();
    click('Play Marquise de Cat');
    expect(sent()).toEqual([{ type: 'chooseFaction', faction: 'marquise' }]);
  });
  test('a choice can be taken back, and with all of them made the game can start', () => {
    show(lobby(1, 'marquise', 'eyrie'));
    expect(screen.queryByText(/may not meet often enough/)).toBeNull();
    click('Give up Marquise de Cat');
    serve(lobby(1, 'marquise', 'eyrie'));
    click('Start the game');
    expect(sent()).toEqual([{ type: 'chooseFaction', faction: null }, { type: 'start' }]);
  });
  test('shows the map, which any player can change', () => {
    show({ ...lobby(1, null, 'eyrie'), map: 'lake' });
    expect(screen.getByRole('heading', { name: 'Lake map' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Play on the Lake map', hidden: true })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Play on the Winter map', hidden: true }));
    expect(sent()).toEqual([{ type: 'chooseMap', map: 'winter' }]);
  });
  test('shows the deck, which any player can change', () => {
    show(lobby(1, null, 'eyrie'));
    expect(screen.getByRole('heading', { name: 'Standard deck' })).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Play with the Exiles & Partisans deck', hidden: true }),
    );
    expect(sent()).toEqual([{ type: 'chooseDeck', deck: 'exiles' }]);
  });
  test('whoever only watches can read about the maps and decks', () => {
    show(lobby(null, null, 'eyrie'));
    expect(button('See all maps')).toBeTruthy();
    expect(button('See all decks')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Play on/, hidden: true })).toBeNull();
  });
  test('warns of factions that rarely meet, but lets them play', () => {
    show(lobby(1, 'vagabond', 'eyrie'));
    expect(screen.getByText(/may not meet often enough/).parentElement?.textContent).toContain(
      'adds up to 12',
    );
    expect(button('Start the game').disabled).toBe(false);
  });
});

describe('how your faction plays', () => {
  const sheet = () => screen.queryByRole('region', { name: 'Marquise de Cat' });
  test('is there to read from the start, until it is closed', () => {
    show(roomFor(realGame(), 0));
    expect(sheet()?.textContent).toContain('Buildings score when you place them');
    fireEvent.click(within(sheet() as HTMLElement).getByRole('button', { name: 'Show the log' }));
    expect(sheet()).toBeNull();
    // Nor does it come back after a choice, for which it always makes way.
    act(() => gesture({ type: 'thing', thing: 'clearing:c1' }));
    act(() => gesture({ type: 'cancel' }));
    expect(sheet()).toBeNull();
  });
  test('is not shown to spectators', () => {
    show(roomFor(realGame(), null));
    expect(sheet()).toBeNull();
  });
});
