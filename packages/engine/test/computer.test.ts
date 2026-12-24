import { expect, test } from 'vitest';
import { anyParam } from '../src/bot/choices.ts';
import { imagine } from '../src/bot/imagine.ts';
import { begin, step } from '../src/core/runtime.ts';
import {
  decide,
  type FactionId,
  type GameState,
  OFFERED_FACTIONS,
  type Param,
  rules,
  STANDARD,
  setUp,
  validParam,
} from '../src/index.ts';
import { meetsGoal } from '../src/rules/dominance.ts';
import { dice, randomOption, randomParam } from './bot.ts';
import { put, Scene, sceneRules } from './scene.ts';

const TABLES: FactionId[][] = [
  ['marquise', 'eyrie', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'duchy', 'corvid'],
  ['hundreds', 'keepers', 'council', 'diaspora'],
  ['knaves', 'marquise', 'eyrie'],
];

/** The position after this many random decisions. */
function played(factions: FactionId[], seed: number, moves: number): GameState {
  const pick = dice(seed);
  let { state } = begin(setUp(factions, [seed, 2, 3, 4]), 0, rules);
  for (let i = 0; i < moves && state.winners.length === 0; i++) {
    const d = state.pending[0];
    if (!d) break;
    const o = randomOption(d.options, pick);
    const param = randomParam(o.param, pick);
    const intent = { decisionId: d.id, optionId: o.id, ...(param === undefined ? {} : { param }) };
    const r = step(state, i, d.seat, intent, rules);
    if (!r.ok) throw new Error(r.error);
    state = r.state;
  }
  return state;
}

/** Until somebody wins. */
function finish(factions: FactionId[], table: Partial<typeof STANDARD> = {}) {
  let { state } = begin(setUp(factions, [7, 7, 7, 7], { ...STANDARD, ...table }), 0, rules);
  const used = new Set<string>();
  let version = 0;
  while (state.winners.length === 0 && version < 900) {
    const seat = state.pending[0]?.seat ?? 0;
    const intent = decide(state, seat, [version, 1, 2, 3], { effort: 15 });
    const r = intent && step(state, version++, seat, intent, rules);
    if (!r?.ok) throw new Error(`could not answer ${state.pending[0]?.kind}: ${r?.error}`);
    state = r.state;
    for (const e of r.events) used.add(e.type);
  }
  expect(state.winners).not.toEqual([]);
  return used;
}

test.each(TABLES)(
  'computer players finish a game: %s, %s, %s',
  (...factions) => {
    finish(factions.filter((f) => f !== undefined));
  },
  180_000,
);
test.each([
  ['winter', null],
  ['lake', 'ferryMoved'],
  ['mountain', 'pathOpened'],
  ['marsh', null],
  ['gorge', null],
])(
  'and on the %s map, where they use what is there',
  (map, sign) => {
    const used = finish(['marquise', 'vagabond', 'eyrie'], { map });
    if (sign) expect(used).toContain(sign);
  },
  180_000,
);

test.each(['exiles', 'squires'])(
  'and with the %s deck',
  (deck) => {
    finish(['marquise', 'alliance', 'eyrie', 'vagabond'], { deck });
  },
  180_000,
);

test.each([
  ['blackmarket', 'rabbittown'],
  ['ferry', 'mousehold'],
  ['treetop', 'lostcity'],
  ['foxburrow', 'legendaryforge'],
])(
  'and with the landmarks %s and %s',
  (...from) => {
    finish(['eyrie', 'marquise', 'vagabond'], { landmarks: { count: 2, from } });
  },
  180_000,
);

test.each([
  ['protector', 'bearers', 'smugglers'],
  ['flotilla', 'band', 'spies'],
  ['prophets', 'vaults', 'patrol'],
])(
  'and with hirelings: %s, %s, %s',
  (...hirelings) => {
    const used = finish(['eyrie', 'alliance', 'vagabond'], { hirelings });
    for (const e of ['hirelingEarned', 'hirelingHired', 'hirelingTired']) expect(used).toContain(e);
  },
  180_000,
);

test('every faction on offer is played in one of these games', () => {
  expect(new Set(TABLES.flat())).toEqual(new Set(OFFERED_FACTIONS));
});

test("a computer player breaks a dominance goal that would be met at its owner's next turn", () => {
  const { state } = new Scene(['marquise', 'birds', 'mice'], (s) => {
    put(s, 0, 'warrior', 'b2', 8);
    for (const at of ['a2', 'c1', 'b3'] as const) put(s, 1, 'warrior', at);
    const rival = s.seats[1];
    if (rival) rival.victory = { type: 'dominance', card: 'dominance-mouse', suit: 'mouse' };
    s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase: 'daylight', since: 0 } }];
  });
  let s = state;
  expect(meetsGoal({ s, rules: sceneRules }, 1)).toBe(true);
  for (let version = 0; s.turn.number === state.turn.number && version < 60; version++) {
    const seat = s.pending[0]?.seat ?? 0;
    const intent = decide(s, seat, [version, 1, 2, 3], { rules: sceneRules });
    const r = intent && step(s, version, seat, intent, sceneRules);
    if (!r?.ok) throw new Error(r?.error);
    s = r.state;
  }
  expect(meetsGoal({ s, rules: sceneRules }, 1)).toBe(false);
});

test('what a computer player imagines does not depend on anything hidden', () => {
  for (const factions of TABLES) {
    for (const moves of [30, 90, 150]) {
      const real = played(factions, moves, moves);
      for (const seat of real.seats.keys()) {
        // Another table that looks the same to this seat.
        const other = imagine(real, seat, rules, [moves, seat, 5, 6]);
        const entropy = [1, 2, 3, 4] as const;
        expect(imagine(other, seat, rules, [...entropy])).toEqual(imagine(real, seat, rules, [...entropy]));
        expect(decide(other, seat, [...entropy], { effort: 40 })).toEqual(
          decide(real, seat, [...entropy], { effort: 40 }),
        );
      }
    }
  }
});

test('whatever only its owner knows is imagined anew', () => {
  for (const id of OFFERED_FACTIONS) {
    const { secrets, imagined } = rules.factions[id] ?? {};
    expect(imagined !== undefined, id).toBe(secrets !== undefined);
  }
  const { imagined } = rules.factions.corvid ?? {};
  const own = (a: string, b: string) => ({
    plots: { c1: { plot: a, isUp: false }, c2: { plot: 'bomb', isUp: true }, c3: { plot: b, isUp: false } },
    placed: { turn: 1, count: 1 },
  });
  const inOrder = <T extends string>(items: T[]) => items.toSorted();
  expect(imagined?.(own('raid', 'bomb'), inOrder)).toEqual(imagined?.(own('snare', 'extortion'), inOrder));
  expect(imagined?.(own('raid', 'bomb'), inOrder)).toMatchObject({
    plots: { c2: { plot: 'bomb', isUp: true } },
  });
});

test('imagining keeps what the seat sees, and every card', () => {
  const real = played(TABLES[0] ?? [], 3, 120);
  const cards = (s: GameState) =>
    [...s.deck, ...s.hands.flat(), ...s.seats.flatMap((st) => Object.values(st.piles).flat())].toSorted();
  for (const seat of real.seats.keys()) {
    const table = imagine(real, seat, rules, [9, 9, 9, 9]);
    expect(table.hands[seat]).toEqual(real.hands[seat]);
    expect(table.hands.map((h) => h.length)).toEqual(real.hands.map((h) => h.length));
    expect(cards(table)).toEqual(cards(real));
  }
});

test('a choice of cards keeps to its limits', () => {
  const pick = dice(5);
  const atMost = [{ count: 1, of: ['a', 'b'] }];
  const spec: Param = { type: 'subset', min: 1, size: 3, of: ['a', 'b', 'c', 'd'], atMost };
  for (let i = 0; i < 100; i++) expect(validParam(spec, anyParam(spec, pick))).toBe(true);
});
