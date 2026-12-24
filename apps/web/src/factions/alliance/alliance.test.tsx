import { applyIntent, type CardId, type GameState, type Json, type Param, type Session } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { showAllChoices } from '../../lib/allChoices.ts';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import { act, allianceGame, decisionOf, namesFor, publicLog, roomFor } from '../../test/fixtures.ts';
import { Room } from '../../ui/Room.tsx';

/* The table with Ana as the Alliance, Ben as the Marquise and Cat as the Eyrie. */

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  Element.prototype.scrollTo = () => {};
  localStorage.clear();
  FakeSocket.all = [];
  showAllChoices(true);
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
  serve(room);
}
const serve = (room: RoomState) => change(() => FakeSocket.last.receive(room));
const sent = () => FakeSocket.last.sent.map((s) => JSON.parse(s)).find((m) => m.type === 'intent')?.intent;
/** In the list of buttons, not on the player's board, which has some of the same. */
const button = (name: string | RegExp) =>
  screen
    .getAllByRole<HTMLButtonElement>('button', { name })
    .find((b) => !b.closest('[data-board]')) as HTMLButtonElement;
const click = (name: string | RegExp) => fireEvent.click(button(name));
const region = (name: string) => screen.getByRole('region', { name });
const actions = () => within(region('Your actions'));
const supporters = () => within(region('Your supporters'));
const texts = (s: Session, viewer: number | null) =>
  groupLog(publicLog(s, viewer), namesFor(s)).flatMap((g) => g.lines.map((l) => l.text));

const ANVIL = 'anvil-fox-1';
const RACKET = 'protection-racket-fox-1';
const COBBLER = 'cobbler-rabbit-1';
const CARDS: CardId[] = [ANVIL, RACKET, COBBLER];

function sympathyInFox6(s: GameState) {
  s.board.c6?.tokens.push({ seat: 0, name: 'sympathy' });
  const own = s.seats[0];
  if (own) own.supply.sympathy = 9;
}
function withBase(s: GameState) {
  sympathyInFox6(s);
  s.board.c6?.buildings.push({ seat: 0, name: 'base-fox' });
  const own = s.seats[0];
  if (!own) return;
  own.boxed = 2;
  Object.assign(own.supply, { 'base-fox': 0, warrior: 7 });
  Object.assign(s.board.c6 ?? {}, { warriors: { 0: 1 } });
}

/** Ana spreads sympathy to Fox 6, and Ben marches into it. */
function outrage(hand: CardId[]) {
  const start = allianceGame(CARDS, (s) => {
    s.deck = s.deck.filter((card) => !hand.includes(card));
    s.hands[1] = hand;
  });
  let game = act(start, 'spread:c6', [ANVIL]);
  while (game.state.turn.seat === 0) game = act(game, 'end');
  const march = decisionOf(game).options.find((o) => o.id === 'move:c1:c6' || o.id === 'move:c4:c6');
  game = act(game, march?.id ?? '', 1);
  expect(decisionOf(game).kind).toBe('alliance.outrage');
  return game;
}
const matching = outrage(['root-tea-fox-1', 'smugglers-trail-rabbit-1', 'crossbow-bird-1']);
const none = outrage(['smugglers-trail-rabbit-1', 'scouting-party-mouse-2']);

describe('supporters', () => {
  test('are open to their owner alone, by suit, beside the hand', () => {
    show(roomFor(allianceGame(CARDS), 0));
    // The first question is about them, so they come up by themselves.
    const names = supporters()
      .getAllByRole('listitem')
      .map((li) => li.querySelector('strong')?.textContent);
    expect(names).toEqual(['Fox: Anvil', 'Fox: Protection Racket', 'Rabbit: Cobbler']);
    expect(button(/^Supporters/).textContent).toBe('Supporters (3)Fox 2Rabbit 1');
    click('Hand (3)');
    expect(region('Your hand').querySelectorAll('li')).toHaveLength(3);

    for (const viewer of [1, 2]) {
      show(roomFor(allianceGame(CARDS), viewer));
      expect(screen.queryByRole('region', { name: 'Your supporters' })).toBeNull();
      expect(document.body.textContent).toContain('Supporters3 of 5');
      expect(document.body.textContent).not.toContain('Protection Racket');
    }
  });

  test('come up as well when there is no choice between them', () => {
    show(roomFor(allianceGame([ANVIL, COBBLER, 'root-tea-mouse-1']), 0));
    fireEvent.click(supporters().getByRole('button', { name: /:\s?Cobbler/ }));
    expect(actions().getByRole('button', { name: /^Spread sympathy/ })).toBeTruthy();
  });

  test('are chosen by clicking them', () => {
    show(roomFor(allianceGame(CARDS), 0));
    // Nothing else can be done yet, so the map asks where at once.
    click('Fox 6 (centre left)');
    expect(actions().getByRole('heading').textContent).toBe(
      'Spread sympathy in Fox 6 (centre left): choose which supporter to spend',
    );
    fireEvent.click(supporters().getByRole('button', { name: /:\s?Protection Racket/ }));
    expect(supporters().getByRole('button', { name: /:\s?Protection Racket/ }).ariaPressed).toBe('true');
    click('Spread sympathy in Fox 6 (centre left)');
    expect(sent()).toMatchObject({ optionId: 'spread:c6', param: [RACKET] });
  });

  test('a revolt says what it does before it is chosen', () => {
    const bird = 'sappers-bird-1';
    show(roomFor(allianceGame([ANVIL, RACKET, bird], sympathyInFox6), 0));
    click('Revolt');
    expect(actions().getByText(/^This removes everything your enemies have there\./)).toBeTruthy();
    fireEvent.click(supporters().getByRole('button', { name: /:\s?Anvil/ }));
    expect(actions().getByText('1 more to choose.')).toBeTruthy();
    fireEvent.click(supporters().getByRole('button', { name: /:\s?Sappers/ }));
    click('Revolt in Fox 6 (centre left)');
    expect(sent()).toMatchObject({ optionId: 'revolt:c6', param: [ANVIL, bird] });
  });

  test('a card that a full stack would waste needs a second look', () => {
    const full = act(
      allianceGame(CARDS, (s) => {
        s.seats[0]?.piles.supporters?.push('root-tea-mouse-1', 'mouse-in-a-sack-mouse-1');
        s.hands[0] = ['root-tea-fox-1', 'crossbow-bird-1'];
      }),
      'end',
    );
    show(roomFor(full, 0));
    click('Mobilize a supporter');
    click(/^Root Tea/);
    expect(sent()).toBeUndefined();
    expect(actions().getByText(/you can hold only 5 supporters, so this card is wasted/)).toBeTruthy();
    click(/^Mobilize Root Tea/);
    expect(sent()).toMatchObject({ optionId: 'mobilize:root-tea-fox-1' });
  });

  test('too many without a base are discarded by choice, with words for those who wait', () => {
    const game = allianceGame(CARDS);
    const room = roomFor(game, 0);
    const question = {
      id: 'discard',
      action: 'discard',
      label: 'Discard',
      param: { type: 'subset', size: 1, of: CARDS },
    } as const;
    const decision = { ...decisionOf(game), kind: 'alliance.supporters', unavailable: [] };
    show({ ...room, view: room.view && { ...room.view, decisions: [{ ...decision, options: [question] }] } });
    fireEvent.click(supporters().getByRole('button', { name: /:\s?Cobbler/ }));
    click('Discard');
    expect(sent()).toMatchObject({ optionId: 'discard', param: [COBBLER] });
    expect(deciding('alliance.supporters')).toBe('discarding supporters');
  });
});

describe('outrage', () => {
  test('asks the payer for a card that fits, and to be sure', () => {
    show(roomFor(matching, 1));
    expect(actions().getByRole('heading').textContent).toBe(
      'Outrage! You moved warriors into Fox 6. Give the Alliance a fox or bird card.',
    );
    const choices = actions().getAllByRole('button', { name: /\(/ });
    expect(choices.map((b) => b.textContent)).toEqual(['Root Tea (Fox)', 'Crossbow (Bird)']);
    click('Crossbow (Bird)');
    expect(sent()).toBeUndefined();
    click(/^Give Crossbow to /);
    expect(sent()).toMatchObject({ optionId: 'give:crossbow-bird-1' });
  });
  test('without such a card they show their hand', () => {
    show(roomFor(none, 1));
    expect(actions().getByRole('heading').textContent).toContain('you must show the Alliance your hand');
    expect(button('Give a card').disabled).toBe(true);
    click('Show your hand to the Alliance');
    expect(sent()).toMatchObject({ optionId: 'decline' });
  });
  test('looks the same to the others, whatever the payer holds', () => {
    for (const viewer of [0, 2]) {
      const seen = [matching, none].map((game) => {
        show(roomFor(game, viewer));
        return region('Whose turn it is').textContent;
      });
      expect(seen[0]).toContain('Waiting on Ben: paying for Outrage');
      expect(seen[0]).toBe(seen[1]);
    }
  });

  test('a hand that was shown stays open for the Alliance until they close it, and for nobody else', () => {
    const shown = act(none, 'decline');
    for (const viewer of [1, 2, null]) {
      show(roomFor(shown, viewer));
      if (viewer === null) click('Just watch');
      expect(screen.queryByRole('region', { name: 'Shown to you' })).toBeNull();
    }
    show(roomFor(shown, 0));
    expect(region('Shown to you').textContent).toMatch(
      /^Ben showed you their hand\. Nobody else saw these cards:/,
    );
    fireEvent.click(within(region('Shown to you')).getByRole('button', { name: /^Smuggler's Trail/ }));
    expect(region("Smuggler's Trail")).toBeTruthy();
    // Still there after loading the page again, but not once it has been closed.
    show(roomFor(shown, 0));
    fireEvent.click(within(region('Shown to you')).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('region', { name: 'Shown to you' })).toBeNull();
    show(roomFor(shown, 0));
    expect(screen.queryByRole('region', { name: 'Shown to you' })).toBeNull();
  });
});

describe('the panel', () => {
  const card = () =>
    screen.getByRole('button', { name: /^Ana.*read more/ }).closest('[data-seat]')?.textContent;
  test('shows where they stand', () => {
    show(roomFor(allianceGame(CARDS, sympathyInFox6), 1));
    expect(card()).toContain('Fox base: not builtRabbit base: not builtMouse base: not built');
    expect(card()).toContain('Sympathy1 of 10 placedNext: 1 card, +1');
    expect(card()).toContain('Warriors left10');
    expect(card()).toMatch(/Supporters3 of 5.*Officers0/);
    expect(card()).not.toContain('Operations');
  });
  test('and with a base and officers, in their Evening', () => {
    let game = allianceGame(CARDS, withBase);
    for (let i = 0; i < 2; i++) game = act(game, 'end');
    show(roomFor(game, 1));
    expect(card()).toContain('Fox base: Fox 6');
    expect(card()).toContain('Warriors left7');
    expect(card()).toMatch(/Operations left2.*Supporters3.*Officers2/);
    show(roomFor(game, 0));
    click('End turn');
    expect(sent()).toBeUndefined();
    expect(actions().getByText(/You have 2 operations left/)).toBeTruthy();
  });
  test('opens to every cost, and to where a revolt can still come', () => {
    show(roomFor(allianceGame(CARDS, sympathyInFox6), 1));
    click(/^Ana, read more/);
    click('Show the whole board');
    const details = region('Ana').textContent;
    expect(details).toContain('Costs1112223333Scores+0+1+1+1+2+2+3+4+4+4');
    expect(details).toContain('Possible in Fox 6, for 2 supporters of its suit.');
    expect(details).toContain('Without a base they can hold 5.');
  });
});

describe('the log', () => {
  test('tells the owner which supporters they have, and the others how many', () => {
    const game = allianceGame(CARDS);
    expect(texts(game, 0)).toContain(
      'Ana drew Anvil (Fox), Protection Racket (Fox), and Cobbler (Rabbit) for their supporters. Only you see which.',
    );
    for (const viewer of [1, null])
      expect(texts(game, viewer)).toContain('Ana drew 3 cards for their supporters.');
  });
  test('spreading and mobilizing', () => {
    let game = act(act(allianceGame(CARDS), 'spread:c6', [ANVIL]), 'end');
    const card = game.state.hands[0]?.[0];
    game = act(game, `mobilize:${card}`);
    expect(texts(game, 1).slice(-3)).toEqual([
      'Ana placed a sympathy token in Fox 6.',
      'Ana discarded Anvil (Fox) from their supporters.',
      'Ana added a card to their supporters.',
    ]);
    expect(texts(game, 0).at(-1)).toMatch(/^Ana added .+ to their supporters\. Only you see which\.$/);
  });
  test('a revolt', () => {
    const revolt = act(allianceGame([ANVIL, RACKET], sympathyInFox6), 'revolt:c6');
    const game = act(revolt, 'decline'); // Field Hospitals
    expect(texts(game, 1).slice(-6)).toEqual([
      'Ana started a revolt in Fox 6!',
      'Ana discarded Anvil (Fox) and Protection Racket (Fox) from their supporters.',
      'Ben lost 1 warrior in Fox 6.',
      'Ana placed the fox base in Fox 6.',
      'Ana placed 1 warrior in Fox 6.',
      'Ana gained 1 officer.',
    ]);
  });
  test('outrage, paid with a card or without', () => {
    const paid = act(matching, 'give:crossbow-bird-1');
    expect(texts(paid, 2).slice(-2)).toEqual([
      'Outrage in Fox 6: Ben owes Ana a matching card.',
      "Ben added a card to Ana's supporters.",
    ]);
    for (const viewer of [0, 1]) {
      expect(texts(paid, viewer).at(-1)).toBe(
        "Ben added Crossbow (Bird) to Ana's supporters. Only the two of you see which.",
      );
    }
    const shown = act(none, 'decline');
    expect(texts(shown, 2).slice(-2)).toEqual([
      'Outrage without a matching card: Ben showed Ana their hand.',
      'Ana drew a card for their supporters.',
    ]);
    expect(texts(shown, 0).at(-2)).toBe(
      "Outrage without a matching card: Ben showed Ana their hand: Smuggler's Trail (Rabbit) and Scouting Party (Mouse).",
    );
  });

  test('whole games have words for every decision and everything that happens', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      let game = allianceGame([]);
      const pick = dice(seed);
      for (let i = 0; i < 500 && game.state.winners.length === 0; i++) {
        const d = decisionOf(game);
        kinds.add(d.kind);
        const useful = d.options.filter((o) => !o.causesTurmoil && o.action !== 'end');
        const choices = useful.length > 0 && pick(6) > 0 ? useful : d.options;
        const option = choices[pick(choices.length)];
        const param = anyParam(option?.param, pick);
        const intent = {
          decisionId: d.id,
          optionId: option?.id ?? '',
          ...(param === undefined ? {} : { param }),
        };
        const r = applyIntent(game, d.seat, intent);
        if (!r.ok) throw new Error(`${option?.id}: ${r.error}`);
        game = r.session;
      }
      for (const viewer of [0, 1, null]) {
        expect(texts(game, viewer).filter((x) => /undefined|null|alliance|base-|\bc\d/.test(x))).toEqual([]);
      }
    }
    expect(kinds).toContain('alliance.outrage');
    for (const kind of kinds) expect(deciding(kind), kind).not.toBe('making a decision');
  });
});

function dice(seed: number) {
  let x = seed;
  return (sides: number) => {
    x = (x * 48271) % 2147483647;
    return x % sides;
  };
}
function anyParam(p: Param | undefined, pick: (sides: number) => number): Json | undefined {
  if (p?.type === 'count') return p.min + pick(p.max - p.min + 1);
  if (p?.type === 'subset') return p.of.slice(0, p.size);
  if (!p) return undefined;
  let left = p.total;
  const take = Object.entries(p.max).map(([key, max]) => {
    const n = Math.min(left, max);
    left -= n;
    return [key, n] as const;
  });
  return Object.fromEntries(take.filter(([, n]) => n > 0));
}
