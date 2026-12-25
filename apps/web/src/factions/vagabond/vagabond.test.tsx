import type { GameState, Item, Relationship, Session } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { act as change, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { showAllChoices } from '../../lib/allChoices.ts';
import { groupLog } from '../../lib/log.ts';
import { deciding } from '../../lib/waiting.ts';
import { FakeSocket } from '../../test/fakeSocket.ts';
import {
  act,
  decisionOf,
  namesFor,
  publicLog,
  realGame,
  roomFor,
  vagabondGame,
} from '../../test/fixtures.ts';
import { Room } from '../../ui/Room.tsx';

/* The table with Ana as the Vagabond, who has the first turn, Ben as the Marquise and Cat as the Eyrie. */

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
  change(() => FakeSocket.last.receive(room));
}
const sent = () => FakeSocket.last.sent.map((s) => JSON.parse(s)).find((m) => m.type === 'intent')?.intent;
const actions = () => within(screen.getByRole('region', { name: 'Your actions' }));
const button = (name: string | RegExp) => actions().getByRole<HTMLButtonElement>('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const heading = () => actions().getByRole('heading').textContent;
const texts = (s: Session) =>
  groupLog(publicLog(s, null), namesFor(s)).flatMap((g) => g.lines.map((l) => l.text));

const item = (id: string, name: Item, state: { exhausted?: boolean; damaged?: boolean } = {}) => ({
  id,
  item: name,
  exhausted: false,
  damaged: false,
  ...state,
});
const withItems =
  (...items: ReturnType<typeof item>[]) =>
  (s: GameState) => {
    s.seats[0]?.items.push(...items);
  };
const withBen = (status: Relationship) => (s: GameState) => {
  const own = s.seats[0];
  if (own) own.own = { character: null, relations: { 1: { status, aided: 0 } } };
};
/** In Fox 6, where the Marquise have a warrior and there is a ruin. */
const inFox6 = (character?: string, change?: (s: GameState) => void) =>
  act(vagabondGame(character, change), 'slip:c6');

describe('setup', () => {
  const start = realGame(undefined, ['vagabond', 'marquise', 'eyrie']);
  test('says what each character is good at', () => {
    show(roomFor(start, 0));
    click('Tinker (takes discarded cards): boot, torch, bag, hammer');
    expect(sent()).toMatchObject({ optionId: 'tinker' });
  });
  test('the first forest is chosen on the map', () => {
    show(roomFor(act(start, 'thief'), 0));
    fireEvent.click(screen.getByRole('button', { name: /^Forest D\./ }));
    expect(sent()).toMatchObject({ optionId: 'forest:D' });
  });
  test('the log tells the items along with the character, once', () => {
    const lines = texts(vagabondGame());
    expect(lines).toContain('Ana plays the Thief, with boots, a torch, tea, and a sword.');
    expect(lines.filter((l) => l.includes('took'))).toEqual([]);
  });
});

describe('the panel', () => {
  test('shows items by their state, relationships and quests, to opponents too', () => {
    const game = vagabondGame('thief', withItems(item('x1', 'bag', { damaged: true })));
    for (const viewer of [0, 1]) {
      show(roomFor(game, viewer));
      expect(document.body.textContent).toContain('Damaged');
      if (viewer === 0) {
        const damaged = within(screen.getByRole('group', { name: 'Damaged' }));
        expect(damaged.getByRole('button').ariaLabel).toContain('Bag');
        continue;
      }
      expect(document.body.textContent).toContain('DamagedBag');
      const [relationships] = screen.getAllByRole('list', { name: 'Relationships' });
      expect(relationships?.textContent).toContain('Ben: Indifferent');
      const [quests] = screen.getAllByRole('list', { name: 'Open quests' });
      expect(quests?.querySelectorAll('li')).toHaveLength(3);
    }
  });
  test('a quest can be read', () => {
    show(roomFor(vagabondGame(), 1));
    fireEvent.click(screen.getAllByRole('button', { name: /Read the quest$/ })[0] as HTMLElement);
    expect(document.body.textContent).toContain('the Vagabond can complete this quest by turning');
  });
});

describe('moving', () => {
  test('a slip can go to clearings and forests, or be skipped', () => {
    show(roomFor(vagabondGame(), 0));
    expect(button('Stay here')).toBeTruthy();
    expect(button('Forest G')).toBeTruthy();
    click('Fox 6 (centre left)');
    expect(sent()).toMatchObject({ optionId: 'slip:c6' });
  });
  test('an extra boot for hostile warriors is announced', () => {
    const game = inFox6('thief', (s) => {
      withItems(item('x1', 'boot'))(s);
      withBen('hostile')(s);
    });
    show(roomFor(game, 0));
    click('Move');
    expect(button('Mouse 5 (left) (1 extra boot)')).toBeTruthy();
  });
  test('an ally can come along, with as many warriors as the player likes', () => {
    show(roomFor(inFox6('thief', withBen('allied')), 0));
    click('Move');
    click('Mouse 5 (left)');
    expect(heading()).toBe('Move to Mouse 5 (left): with whom?');
    expect(button('Alone')).toBeTruthy();
    click('Ben');
    // There is a single warrior, so how many isn't a question, and it can be taken back.
    expect(sent()).toMatchObject({ optionId: 'move:c5:with:1', param: 1 });
  });
});

test('the Adventurer can begin at the quest that is completed with another item (Law 26.7.2)', () => {
  const game = inFox6('adventurer', (s) => {
    if (s.seats[0]) s.seats[0].piles.quests = ['give-a-speech-fox'];
  });
  show(roomFor(game, 0));
  const quests = screen.getAllByRole('list', { name: 'Open quests' })[0] as HTMLElement;
  fireEvent.click(within(quests).getByRole('button', { name: /Complete the quest with other items$/ }));
  expect(heading()).toMatch(/^Give a Speech, damaging another item in place of the tea: /);
});

describe('second looks', () => {
  test('a battle with someone who is not hostile yet', () => {
    show(roomFor(inFox6(), 0));
    click(/^Battle/);
    expect(actions().getByText(/If you remove any warriors, this player turns hostile/)).toBeTruthy();
    expect(sent()).toBeUndefined();
  });
  test('a strike that turns someone hostile', () => {
    show(roomFor(inFox6('ranger'), 0));
    click(/^Remove 1 warrior of Ben/);
    expect(actions().getByText('Removing a warrior turns this player hostile.')).toBeTruthy();
    expect(sent()).toBeUndefined();
  });
  test('ending the turn with items left', () => {
    show(roomFor(inFox6(), 0));
    click('End turn');
    expect(actions().getByText(/^You have 3 items left to act with/)).toBeTruthy();
  });
});

test('refreshing says which items are damaged', () => {
  const down = { exhausted: true };
  const items = (['bag', 'coins', 'hammer', 'crossbow', 'tea', 'boot'] as const).map((name, i) =>
    item(`x${i}`, name, i === 0 ? { exhausted: true, damaged: true } : down),
  );
  show(roomFor(vagabondGame('thief', withItems(...items)), 0));
  expect(button('Bag (damaged, face down)')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Bag, face down, damaged' })).toBeTruthy();
  expect(button('Refresh').disabled).toBe(true);

  // What has been chosen looks different from what still can be.
  const boot = screen.getByRole('button', { name: 'Boot, face down' });
  const looks = () => ['board-piece-on', 'board-piece-can'].filter((x) => boot.classList.contains(x));
  expect(looks()).toEqual(['board-piece-can']);
  fireEvent.click(boot);
  expect(looks()).toEqual(['board-piece-on']);
});

test('others read what the Vagabond is deciding', () => {
  const kinds = [
    'character',
    'forest',
    'refresh',
    'slip',
    'aid',
    'ally',
    'damage',
    'capacity',
    'instigate',
    'coerce',
  ];
  for (const kind of kinds) expect(deciding(`vagabond.${kind}`)).not.toBe('making a decision');
  expect(decisionOf(vagabondGame()).kind).toBe('vagabond.slip');
});

test('the log tells about aid and relationships', () => {
  const game = inFox6();
  const aid = decisionOf(game).options.find((o) => o.action === 'aid');
  if (!aid) throw new Error('nobody to aid');
  const lines = texts(act(game, aid.id, ['start-tea']));
  expect(lines.some((x) => /^Aid: Ana gave Ben .+\.$/.test(x))).toBe(true);
  expect(lines).toContain("Ana's relationship with Ben is now Friendly 1.");
});

describe('the other characters', () => {
  const board = () => within(document.querySelector('[data-board]') as HTMLElement);

  test('a burned clearing says so, and the log too', () => {
    const game = act(inFox6('scoundrel'), 'scorch');
    show(roomFor(game, 1));
    expect(screen.getByRole('button', { name: /^Fox 6.*burned down/ })).toBeTruthy();
    expect(document.querySelectorAll('[data-scorched]')).toHaveLength(1);
    expect(texts(game)).toContain(
      'Scorched Earth: Ana left the torch in Fox 6. Nothing can be placed or moved there any more.',
    );
  });
  test('the Vagrant sees what somebody else would deal', () => {
    const game = act(inFox6('vagrant'), 'instigate:1');
    show(roomFor(game, 0));
    fireEvent.click(button(/^Make them attack/));
    const text = document.querySelector('[data-forecast]')?.textContent;
    expect(text).toMatch(/Ben deals.*Ana deals|Ben deals.*You deal/);
    expect(document.body.textContent).toContain('Ben gets the higher roll.');
  });
  test('those without an action of their own show what they do in battle', () => {
    show(roomFor(inFox6('ronin'), 0));
    const strike = board().getByRole('button', { name: /Swift Strike/ });
    expect(strike.getAttribute('aria-disabled')).toBe('true');
  });
  test('Swift Strike is lit in a battle, and used from the board', () => {
    let game = inFox6('ronin', withItems(item('x1', 'sword')));
    const fight = decisionOf(game).options.find((o) => o.action === 'battle');
    game = act(game, fight?.id ?? '');
    for (let i = 0; i < 5 && !decisionOf(game).options.some((o) => o.action === 'use:faction'); i++)
      game = act(game, decisionOf(game).options.at(-1)?.id ?? '');
    show(roomFor(game, 0));
    const strike = board().getByRole('button', { name: /Swift Strike/ });
    expect(strike.getAttribute('aria-disabled')).toBe('false');
    fireEvent.click(strike);
    expect(sent()).toMatchObject({ optionId: 'use:faction:swift' });
  });
  test('what a card of the Jailor can do is on the same buttons', () => {
    const start = inFox6('jailor');
    const spend = decisionOf(start).options.find((o) => o.action === 'coerce');
    if (!spend) return; // no card of the suit
    show(roomFor(act(start, spend.id), 0));
    expect(board().getByRole('button', { name: /Move$/ }).getAttribute('aria-disabled')).toBe('false');
  });
});
