import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import {
  evolve,
  type PublicEvent,
  redactEvent,
  rules,
  type Seat,
  type Session,
  viewFor,
} from '../src/index.ts';
import { act, custom, decisionOf, lastEvents, newSession, playRandomly, setWarriors } from './helpers.ts';

const games = fc.tuple(
  fc.integer({ min: 2, max: 4 }),
  fc.integer({ min: 1, max: 1e9 }),
  fc.array(fc.nat(1e6), { maxLength: 120 }),
);
const sent = (s: Session, viewer: Seat | null) => ({
  view: viewFor(s.state, viewer),
  events: lastEvents(s).map((e): PublicEvent => redactEvent(s.state, e, viewer)),
});

test('nobody is ever sent a card they may not see, or any random state', async () => {
  const kinds = new Set<string>();
  await fc.assert(
    fc.property(games, ([players, seed, picks]) => {
      playRandomly(players, seed, picks, (before, after) => {
        for (const d of after.state.pending) kinds.add(d.kind);
        for (const viewer of [null, ...after.state.seats.keys()]) {
          const wire = JSON.stringify(sent(after, viewer));
          // Cards the viewer held a moment ago are no secret from them.
          const known = new Set(
            viewer === null
              ? []
              : [...(before.state.hands[viewer] ?? []), ...(after.state.hands[viewer] ?? [])],
          );
          for (const card of before.state.discard) known.add(card);
          // Played openly, even if the empty deck takes it at once.
          for (const e of lastEvents(after)) {
            if (e.type === 'cardMoved' && e.to.zone === 'discard') known.add(e.card);
          }
          const hidden = [...after.state.deck, ...after.state.hands.flat()].filter((c) => !known.has(c));
          for (const card of hidden) expect(wire).not.toContain(card);
          expect(wire).not.toContain('"rng"');
          expect(wire).not.toContain('"stack"');
        }
      });
    }),
    // Chance alone sometimes brings no ambush that could be foiled.
    { examples: [[[2, 27, [105, 136, 606, 662, 0]]]] },
  );
  // Guard against a test that passes only because nothing interesting happened.
  expect([...kinds].toSorted()).toEqual(['battle.ambush', 'battle.foil', 'turn.action']);
}, 180_000);

test('others cannot tell whether the defender holds an ambush', () => {
  const seenBy = (hand: string[], viewer: Seat | null) => {
    const s = custom((x) => {
      setWarriors(x, { c7: { 0: 3, 1: 3 } });
      x.hands = [[], hand, []];
    }, 3);
    return JSON.stringify(sent(act(s, 0, 'battle:c7:1'), viewer));
  };
  for (const viewer of [null, 0, 2]) {
    expect(seenBy(['ambush-mouse-1'], viewer)).toBe(seenBy(['anvil-fox-1'], viewer));
  }
});

test('others cannot tell whether the attacker could foil an ambush', () => {
  const seenBy = (hand: string[], viewer: Seat | null) => {
    const s = custom((x) => {
      setWarriors(x, { c7: { 0: 3, 1: 3 } });
      x.hands = [hand, ['ambush-bird-1'], []];
    }, 3);
    return JSON.stringify(sent(act(act(s, 0, 'battle:c7:1'), 1, 'ambush:ambush-bird-1'), viewer));
  };
  for (const viewer of [null, 1, 2]) {
    expect(seenBy(['ambush-mouse-1'], viewer)).toBe(seenBy(['anvil-fox-1'], viewer));
  }
});

test('an event nobody has classified is refused, not sent', () => {
  expect(() =>
    redactEvent(newSession().state, { type: 'plotRevealed', card: 'secret' } as never, 1),
  ).toThrow();
});

test('only the deciding seat gets options, reasons and prompts', () => {
  const s = newSession(3);
  const { frame, ...decision } = decisionOf(s, 0);
  expect(frame).toEqual(expect.any(Number)); // internal
  expect(viewFor(s.state, 0).decisions).toEqual([decision]);
  expect(viewFor(s.state, 1).decisions).toEqual([]);
  expect(viewFor(s.state, 1).waitingOn).toEqual([{ seat: 0, kind: 'turn.action', lawRef: 'practice' }]);
});

test('pieces and cards are conserved, a live game always waits on someone, and events rebuild the board', async () => {
  await fc.assert(
    fc.property(games, ([players, seed, picks]) => {
      const start = newSession(players, seed);
      const cards = [...start.state.deck, ...start.state.hands.flat()].toSorted();
      const totals = (s: Session) =>
        s.state.seats.map(
          (p, seat) =>
            (p.supply.warrior ?? 0) +
            Object.values(s.state.board).reduce((n, c) => n + (c.warriors[seat] ?? 0), 0),
        );
      const end = playRandomly(players, seed, picks, (_, s) => {
        expect(totals(s)).toEqual(totals(start));
        expect([...s.state.deck, ...s.state.discard, ...s.state.hands.flat()].toSorted()).toEqual(cards);
        expect(s.state.winners.length > 0).toBe(s.state.pending.length === 0);
      });
      const replay = structuredClone(start.state);
      for (const entry of end.log.slice(1))
        if (entry.type === 'step') for (const e of entry.events) evolve(rules, replay, e);
      for (const k of ['seats', 'board', 'deck', 'discard', 'hands', 'turn', 'winners'] as const) {
        expect(replay[k]).toEqual(end.state[k]);
      }
    }),
  );
});

test('the same seed and choices give the same game', () => {
  const picks = Array.from({ length: 60 }, (_, i) => (i * 7919) % 1000);
  expect(playRandomly(3, 5, picks)).toEqual(playRandomly(3, 5, picks));
});
