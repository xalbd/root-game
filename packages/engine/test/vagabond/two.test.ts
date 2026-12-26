import { describe, expect, test } from 'vitest';
import { quests } from '../../src/content/quests.ts';
import { seedRng } from '../../src/core/rng.ts';
import { type GameState, type Item, reachCheck, setUp, whyNoDraft } from '../../src/index.ts';
import { reseed } from '../../src/reseed.ts';
import { fillRuins } from '../../src/rules/ruins.ts';
import { startOfGame } from '../../src/rules/turn.ts';
import { revealsNothing } from '../../src/view.ts';
import { Play } from '../play.ts';
import { deal, put, Scene, sceneRules } from '../scene.ts';
import { daylight, itemsOf, offered, refused, type Start, scoreOf, statusOf, summaryOf } from './table.ts';

/** Both in the game, the second one in seat 1 and the Marquise in seat 2. */
const two = (start: Start) =>
  daylight({
    ...start,
    others: ['vagabond-2', 'marquise'],
    also(s) {
      s.pawns[1] ??= { at: 'clearing', clearing: 'c3' };
      start.also?.(s);
    },
  });
const hide = (s: GameState, at: string, ...items: Item[]) => {
  const c = s.board[at];
  if (c) c.ruin = { items: items.map((item) => ({ id: `ruin-${item}`, item })) };
};
const ruinAt = (s: Scene, viewer: number | null) => s.view(viewer).clearings.find((c) => c.id === 'b1');
const setup = (seed: number) =>
  new Scene(['vagabond', 'vagabond-2', 'marquise'], (s) => {
    s.rng = seedRng([seed, 2, 3, 4]);
    s.stack = [
      { id: 0, kind: 'turn', step: 'begin', data: startOfGame },
      { id: 1, kind: 'setup', step: 'next', data: 0 },
    ];
    s.nextFrameId = 2;
  });
/** Up to where the first Vagabond chooses a character. */
function started(seed: number) {
  const s = setup(seed);
  while (s.asked[0]?.startsWith('2 marquise')) s.answer(s.options()[0] as string);
  return s;
}

describe('law 9.7.1: setup', () => {
  test('it is random who of them sets up first', () => {
    const first = Array.from({ length: 12 }, (_, seed) => started(seed + 1).asked[0]);
    expect(new Set(first)).toEqual(new Set(['0 vagabond.character', '1 vagabond.character']));
  });
  test('two characters, one deck of quests, and two items under each ruin', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = started(seed).answer('thief').answer('forest:west');
      expect(s.options()).not.toContain('thief');
      s.answer('tinker').answer('forest:west');
      const [one, other] = [summaryOf(s, 0), summaryOf(s, 1)];
      expect(one.quests.open).toHaveLength(3);
      expect(other.quests.open).toEqual(one.quests.open);
      const cards = s.state.seats.flatMap((x) => Object.values(x.piles).flat());
      expect(cards.toSorted()).toEqual(quests.map((q) => q.id).toSorted());
      const under = Object.values(s.state.board).flatMap((c) => (c.ruin ? [c.ruin.items] : []));
      expect(under.map((x) => x.length)).toEqual([2, 2, 2]);
      expect(new Set(under.flat().map((x) => x.id)).size).toBe(6);
      const own = s.state.seats.flatMap((x) => x.items.map((i) => i.id));
      expect(new Set(own).size).toBe(own.length);
      for (const viewer of [null, 0, 1, 2]) expect(s.sentTo(viewer)).not.toMatch(/ruin2?-/);
    }
  });
  test('law 14.3.3: a second set joins the first if the second Vagabond comes later', () => {
    const s = new Scene(
      ['marquise', 'hundreds'],
      () => {},
      (c) => {
        fillRuins(c);
        fillRuins(c, 2);
        fillRuins(c);
      },
    );
    expect(s.find('ruinsFilled')).toHaveLength(2);
    const under = Object.values(s.state.board).flatMap((c) => (c.ruin ? [c.ruin.items.length] : []));
    expect(under).toEqual([2, 2, 2]);
  });
  test('law 5.2.1: the second one adds 2 to the reach', () => {
    expect(reachCheck(['vagabond', 'marquise']).total).toBe(15);
    expect(reachCheck(['vagabond', 'vagabond-2', 'marquise']).total).toBe(17);
  });
  test('law 18.2.1: neither plays with the Knaves', () => {
    expect(() => setUp(['knaves', 'vagabond-2', 'eyrie'], [1, 2, 3, 4])).toThrow('play together');
  });
});

describe('law 9.7.2: they share their quests', () => {
  const open = ['errand-fox', 'fundraising-fox', 'expel-bandits-mouse'];
  const shared = (s: GameState) => {
    const [, second] = s.seats;
    s.turn.seat = 1;
    if (second) second.own = { character: 'thief', relations: {}, questsWith: 0 };
    s.pawns[1] = { at: 'clearing', clearing: 'a1' };
    if (second)
      second.items = ['tea', 'boot'].map((x) => ({
        id: x,
        item: x as Item,
        exhausted: false,
        damaged: false,
      }));
    s.seats[0]?.piles.questDeck?.push('escort-mouse');
  };
  test('the second one completes any of them, and keeps count alone', () => {
    const s = two({ quests: open, also: shared });
    expect(s.asked).toEqual(['1 turn.action']);
    s.answer('quest:errand-fox:points');
    const left = ['fundraising-fox', 'expel-bandits-mouse', 'escort-mouse'];
    expect([summaryOf(s, 0).quests, summaryOf(s, 1).quests]).toEqual([
      { open: left, done: [] },
      { open: left, done: ['errand-fox'] },
    ]);
    expect(scoreOf(s, 1)).toBe(1);
  });
});

describe('law 9.7.3: ruins with two items', () => {
  const start = (...items: Item[]): Start => ({
    at: 'b1',
    items: ['torch', 'torch2'],
    also: (s) => hide(s, 'b1', ...items),
  });
  test('the explorer sees both and takes one, and nobody hears about the other', () => {
    const s = two(start('bag', 'boot')).answer('explore');
    expect(s.asked).toEqual(['0 ruin.search']);
    expect(scoreOf(s)).toBe(0);
    expect(revealsNothing(s.state, 0, s.events)).toBe(false);
    expect(s.view(0).clearings.find((c) => c.id === 'b1')?.underRuin).toEqual(['bag', 'boot']);
    for (const viewer of [null, 1, 2]) expect(s.sentTo(viewer)).not.toMatch(/ruin-|\["bag/);
    s.answer('take:ruin-boot');
    expect([itemsOf(s), scoreOf(s)]).toEqual([['torch:e', 'torch2', 'ruin-boot'], 1]);
    expect(s.state.board.b1?.ruin?.items.map((x) => x.id)).toEqual(['ruin-bag']);
    for (const viewer of [null, 0, 1, 2])
      expect(ruinAt(s, viewer)).toMatchObject({ ruin: true, ruinItems: 1 });
    for (const viewer of [null, 1, 2]) expect(s.sentTo(viewer)).not.toMatch(/ruin-bag|\["bag/);
    s.answer('explore');
    expect([scoreOf(s), s.state.board.b1?.ruin]).toEqual([2, null]);
    expect(ruinAt(s, null)).toMatchObject({ ruin: false });
    expect(ruinAt(s, null)).not.toHaveProperty('ruinItems');
    expect(s.find('ruinKept')).toEqual([]);
  });
  test('with one Vagabond there is nothing to count', () => {
    const s = daylight(start('bag'));
    expect(ruinAt(s, null)).toMatchObject({ ruin: true });
    expect(ruinAt(s, null)).not.toHaveProperty('ruinItems');
  });
  test('what somebody has seen stays there when the rest is shuffled again', () => {
    const s = two(start('bag', 'boot')).answer('explore').answer('take:ruin-boot');
    for (let seed = 1; seed < 9; seed++) {
      const copy = structuredClone(s.state);
      reseed(copy, sceneRules, [seed, 2, 3, 4]);
      expect(copy.board.b1?.ruin?.items.map((x) => x.id)).toEqual(['ruin-bag']);
    }
  });
  test('without anything to take, the torch is gone and there is no point', () => {
    const having = (...items: Item[]) =>
      two({
        ...start(...items),
        also(s) {
          hide(s, 'b1', ...items);
          s.seats[0]?.items.push({ id: 'ruin2-bag', item: 'bag', exhausted: false, damaged: true });
        },
      }).answer('explore');
    const both = having('bag', 'boot');
    expect(both.options()).toEqual(['take:ruin-boot']);
    expect(both.decision().unavailable[0]?.reason).toContain('bag');
    const none = having('bag', 'bag');
    expect(none.options()).toEqual(['leave']);
    expect(scoreOf(none.answer('leave'))).toBe(0);
    const one = having('bag');
    expect([one.asked, scoreOf(one), itemsOf(one)[0]]).toEqual([['0 turn.action'], 0, 'torch:e']);
    expect(one.state.board.b1?.ruin?.items).toHaveLength(1);
    // Everyone hears why the ruin is still there.
    for (const s of [none, one])
      expect(s.find('ruinKept')).toEqual([{ type: 'ruinKept', seat: 0, at: 'b1' }]);
    refused(one, 'explore', /already have one/, '9.5.3');
    for (const s of [none, one])
      for (const viewer of [null, 1, 2]) expect(s.sentTo(viewer)).not.toMatch(/ruin-bag"/);
  });
  test('law 14.4.1: the Hundreds choose too', () => {
    const s = new Scene(['hundreds', 'marquise'], (x) => {
      put(x, 0, 'warlord', 'a1');
      put(x, 0, 'mob', 'b1');
      hide(x, 'b1', 'sword', 'boot');
      x.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase: 'birdsong', since: 0 } }];
    });
    expect([s.asked, s.options()]).toEqual([['0 ruin.search'], ['take:ruin-sword', 'take:ruin-boot']]);
    s.answer('take:ruin-sword');
    expect(itemsOf(s)).toEqual(['ruin-sword']);
    expect(s.state.board.b1?.ruin?.items).toHaveLength(1);
  });
});

test('law 9.2.9: they have no relationship, but can aid each other', () => {
  const s = two({
    at: 'c3',
    items: ['tea'],
    also: (x) => deal(x, 0, ...x.deck.filter((id) => id.includes('fox')).slice(0, 1)),
  });
  expect([statusOf(s, 1), statusOf(s, 2)]).toEqual([undefined, 'indifferent']);
  const [aid] = offered(s, 'aid');
  s.answer(aid as string);
  expect([statusOf(s, 1), scoreOf(s), s.state.hands[1]?.length]).toEqual([undefined, 0, 1]);
});

test('law 19.8.1: both can be in a draft, each with a character of their own', () => {
  const from = ['marquise', 'eyrie', 'vagabond', 'vagabond-2'];
  expect(whyNoDraft(from, 3)).toBeNull();
  const seats = ['undrafted', 'undrafted', 'undrafted'];
  for (let seed = 1; seed < 20; seed++) {
    const play = new Play(setUp(seats, [seed, 2, 3, 4], { map: 'autumn', deck: 'base', advanced: { from } }));
    const cards = (play.state.draft ?? []).filter((x) => x.beside);
    expect(cards).toHaveLength(2);
    expect(new Set(cards.flatMap((x) => x.beside)).size).toBe(2);
  }
});
