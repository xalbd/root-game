import { expect, test } from 'vitest';
import { pairFor } from '../src/factions/homelands.ts';
import {
  type FactionId,
  type GameState,
  mapFor,
  OFFERED_FACTIONS,
  OFFERED_HIRELINGS,
  rules,
  STANDARD,
  setUp,
  UNDRAFTED,
  whyNoDraft,
} from '../src/index.ts';
import { adjacentTo, edgeOf, warriorsAt } from '../src/rules/queries.ts';
import { dice, playBots } from './bot.ts';
import { Play } from './play.ts';

const ALL = OFFERED_FACTIONS.filter((id) => id !== 'knaves');
const chosen = { advanced: { from: null } };
const table = (factions: FactionId[], seed = 1, more = {}) =>
  new Play(setUp(factions, [seed, 2, 3, 4], { ...STANDARD, ...chosen, ...more }));
const draft = (players: number, seed = 1, from = ALL, more = {}) =>
  new Play(
    setUp(Array<FactionId>(players).fill(UNDRAFTED), [seed, 2, 3, 4], {
      ...STANDARD,
      advanced: { from },
      ...more,
    }),
  );

/** Steps along paths between two clearings. */
function apart(s: GameState, from: string, to: string): number {
  const steps = new Map([[from, 0]]);
  for (const [at, n] of steps)
    for (const next of adjacentTo({ s, rules }, at)) if (!steps.has(next)) steps.set(next, n + 1);
  return steps.get(to) ?? Number.POSITIVE_INFINITY;
}
const nearest = (s: GameState, seat: number, at: string) =>
  Math.min(
    ...s.seats.flatMap((x, other) => (other === seat ? [] : (x.homelands ?? []).map((h) => apart(s, at, h)))),
  );
const places = (p: Play) =>
  p.decision().options.flatMap((o) => (o.to?.at === 'clearing' ? [o.to.clearing] : []));

test('law 19.8.2: a militant faction comes first, and then one card for each player', () => {
  let locked = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const p = draft(4, seed);
    const pool = p.state.draft ?? [];
    expect(pool).toHaveLength(5);
    expect(new Set(pool.map((x) => x.faction)).size).toBe(5);
    expect(rules.factions[pool[0]?.faction ?? '']?.isMilitant).toBe(true);
    // 19.8.2.2
    const last = pool.at(-1);
    expect(pool.filter((x) => x.isLocked)).toEqual(
      last && !rules.factions[last.faction]?.isMilitant ? [last] : [],
    );
    if (last?.isLocked) {
      locked++;
      expect(p.options()).not.toContain(last.faction);
      expect(p.decision().unavailable[0]?.lawRef).toBe('19.8.2.2');
    }
    // 19.8.2.3
    for (const { faction, beside } of pool)
      expect(beside?.length).toBe(faction === 'vagabond' ? 1 : undefined);
  }
  expect(locked).toBeGreaterThan(10);
});

test('law 19.8.2.2: the locked card can be chosen after a militant one', () => {
  for (let seed = 1; ; seed++) {
    const p = draft(3, seed);
    const last = p.state.draft?.at(-1);
    if (!last?.isLocked) continue;
    p.answer(p.state.draft?.[0]?.faction ?? '');
    expect(p.state.draft).toContainEqual({
      faction: last.faction,
      ...(last.beside && { beside: last.beside }),
    });
    return;
  }
});

test('law 19.8.2.1: two players draft militant factions only', () => {
  for (let seed = 1; seed <= 20; seed++)
    for (const { faction } of draft(2, seed).state.draft ?? [])
      expect(rules.factions[faction]?.isMilitant).toBe(true);
});

test('law 19.8.2.4: the Knaves choose three of the four Captains beside their card', () => {
  for (let seed = 1; ; seed++) {
    const from = ['marquise', 'eyrie', 'duchy', 'knaves'];
    const p = draft(3, seed, from);
    const card = p.state.draft?.find((x) => x.faction === 'knaves');
    expect(card?.beside).toHaveLength(4);
    if (card?.isLocked) continue;
    p.answer('knaves');
    expect(p.options().toSorted()).toEqual(card?.beside?.toSorted());
    return;
  }
});

test('law 19.6.5: nobody drafts the faction of a hireling', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const p = draft(3, seed, ALL, { hirelings: OFFERED_HIRELINGS.map((x) => x.id) });
    const gone = OFFERED_HIRELINGS.filter(({ id, demoted }) =>
      p.state.hirelings?.some((h) => h.id === id || h.id === demoted.id),
    ).flatMap((x) => x.factions);
    p.until('undrafted.choose');
    for (const { faction } of p.state.draft ?? []) expect(gone).not.toContain(faction);
  }
});

test('law 19.8.1: what can be drafted', () => {
  expect(whyNoDraft(ALL, 6)).toBeNull();
  expect(
    whyNoDraft(
      ALL,
      6,
      OFFERED_HIRELINGS.map((x) => x.id),
    ),
  ).toBeNull();
  expect(whyNoDraft(OFFERED_FACTIONS, 4)).toBe('clash');
  expect(whyNoDraft(['marquise', 'eyrie', 'cult'], 2)).toBe('too-few');
  expect(whyNoDraft(['alliance', 'cult', 'corvid', 'council'], 3)).toBe('no-militants');
  expect(() => draft(4, 1, OFFERED_FACTIONS)).toThrow();
});

test('law 19.8.3: the last player sets up first, then the player before them', () => {
  const p = draft(3, 5);
  expect(p.decision().seat).toBe(2);
  const [first] = p.options();
  p.answer(first as string);
  expect(p.state.seats[2]?.faction).toBe(first);
  p.until('undrafted.choose');
  expect(p.decision().seat).toBe(1);
});

test('law 19.7 and 19.10: everybody draws five cards and keeps three, at the same time', () => {
  const p = table(['eyrie', 'alliance']);
  expect(p.state.hands.map((h) => h.length)).toEqual([5, 5]);
  p.until('hand.keep');
  expect(p.state.pending.map((d) => d.seat)).toEqual([0, 1]);
  const hand = p.state.hands[0] ?? [];
  const back = hand.slice(0, 2);
  const deck = p.state.deck.length;
  p.answer('putBack', back);
  expect(p.state.hands[0]).toEqual(hand.slice(2));
  expect(p.state.deck).toHaveLength(deck + 2);
  // The others don't learn which.
  const seen = p.view(1);
  expect(JSON.stringify(seen)).not.toContain(back[0]);
  p.answer('putBack', p.state.hands[1]?.slice(0, 2));
  expect(p.state.turn.phase).toBe('birdsong');
  expect(p.state.deck).toHaveLength(deck + 4);
});

test('the Eyrie: a homeland on the edge, with two clearings to the next enemy homeland', () => {
  const p = table(['eyrie', 'duchy']);
  p.answer('start:c1');
  p.until('eyrie.corner');
  for (const at of places(p)) expect(nearest(p.state, 0, at)).toBeGreaterThan(2);
  expect(places(p)).not.toContain('c6');
  expect(p.decision().refused).toContainEqual({
    action: 'start',
    piece: 'roost',
    at: 'c1',
    reason: 'It is the homeland of an enemy.',
    lawRef: '19.8.3.1',
  });
});

test('the Cult and the Duchy: warriors beside their homeland, as evenly as possible', () => {
  const p = table(['cult', 'duchy'], 3);
  const [duchy] = places(p);
  p.answer(`start:${duchy}`);
  while (p.decision().kind === 'duchy.followers') p.answer(p.options()[0] as string);
  const around = adjacentTo({ s: p.state, rules }, duchy as string).map((at) =>
    warriorsAt({ s: p.state, rules }, at, 1),
  );
  expect(around.reduce((a, b) => a + b, 0)).toBe(5);
  expect(Math.max(...around) - Math.min(...around)).toBeLessThan(2);
  for (const at of places(p)) expect(nearest(p.state, 0, at)).toBeGreaterThan(1);
  p.answer(`start:${places(p)[0]}`);
  while (p.decision().kind === 'cult.followers') p.answer(p.options()[0] as string);
  expect(p.state.seats[0]?.boxed).toBe(2);
  expect(p.state.seats[0]?.supply.warrior).toBe(25 - 4 - 3 - 2);
});

test('the Marquise: three homelands that hang together, with a building in each', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const p = table(['alliance', 'marquise'], seed);
    const pick = dice(seed);
    for (let i = 0; i < 3; i++) p.answer(p.options()[pick(p.options().length)] as string);
    const homes = p.state.seats[1]?.homelands ?? [];
    expect(new Set(homes).size).toBe(3);
    for (const at of homes) expect(homes.some((x) => apart(p.state, x, at) === 1)).toBe(true);
    expect(places(p).toSorted()).toEqual(homes.toSorted());
    p.answer(p.options()[0] as string);
    while (p.decision().kind === 'marquise.buildings') p.answer(p.options()[0] as string);
    for (const at of homes) expect(p.state.board[at]?.buildings).toHaveLength(1);
    for (const { id } of mapFor(p.state.setup.map, undefined).clearings)
      expect(warriorsAt({ s: p.state, rules }, id, 1)).toBe(homes.includes(id) ? 2 : 1);
  }
});

test('the Keepers: two homelands side by side on the edge', () => {
  const p = table(['keepers', 'eyrie'], 2);
  p.answer('start:c1');
  p.until('keepers.corner');
  p.answer(p.options()[0] as string);
  if (p.decision().kind === 'keepers.edge') p.answer(p.options()[0] as string);
  const [a, b] = p.state.seats[0]?.homelands ?? [];
  expect(apart(p.state, a as string, b as string)).toBe(1);
  for (const at of [a, b]) expect(nearest(p.state, 0, at as string)).toBeGreaterThan(2);
});

test('law 19.8.3.3: with no room beside their first homeland, the Keepers put the second one elsewhere', () => {
  const p = table(['keepers', 'eyrie'], 2);
  const g = { s: p.state, rules };
  const [keepers, eyrie] = p.state.seats;
  if (keepers) keepers.homelands = ['c1'];
  if (eyrie) eyrie.homelands = adjacentTo(g, 'c1');
  const places = pairFor(g, 0, { pieces: ['warrior'], onEdge: true, between: 2 });
  expect(places).not.toEqual([]);
  for (const at of ['c1', ...adjacentTo(g, 'c1')]) expect(places).not.toContain(at);
  for (const at of places) expect(edgeOf(g)).toContain(at);
});

test('the Corvids: a plot that nobody else knows, and then a warrior for each suit', () => {
  const p = table(['eyrie', 'corvid']);
  p.answer('start:c5');
  p.answer('plot:bomb:c5');
  expect(JSON.stringify(p.view(0))).not.toContain('bomb');
  while (p.decision().kind === 'corvid.scatter') p.answer(p.options()[0] as string);
  expect(p.state.seats[1]?.supply.warrior).toBe(15 - 4);
  expect(p.state.board.c5?.tokens).toHaveLength(1);
});

test.each([2, 3, 4, 5, 6])(
  'random players draft at a table of %i, and finish their games',
  (players) => {
    const from = [ALL, OFFERED_FACTIONS.filter((id) => id !== 'vagabond')];
    const maps = ['autumn', 'winter', 'lake', 'mountain', 'marsh', 'gorge'];
    for (let seed = 1; seed <= 3; seed++) {
      const map = maps[(players * 3 + seed) % maps.length] as string;
      const hirelings = seed % 2 ? { hirelings: OFFERED_HIRELINGS.map((x) => x.id) } : {};
      const p = setUp(Array<FactionId>(players).fill(UNDRAFTED), [seed, 2, 3, 4], {
        ...STANDARD,
        map,
        advanced: { from: from[seed % 2] ?? ALL },
        ...hirelings,
      });
      playBots(rules, p, seed, 4000 * 2);
    }
  },
  300_000,
);
