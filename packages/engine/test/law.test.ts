import { describe, expect, test } from 'vitest';
import { type GameEvent, getCard, getMap, rules, undoStatus } from '../src/index.ts';
import { mayMove, rulerOf } from '../src/rules/queries.ts';
import {
  act,
  custom,
  decisionOf,
  lastEvents,
  newSession,
  setWarriors,
  tryAct,
  type Warriors,
  warriorsOf,
} from './helpers.ts';

/** One clearing (mouse), attacker is seat 0. Hands are set, supplies are not adjusted. */
const duel = (attackers: number, defenders: number, hands: [string[], string[]], seed = 1) =>
  custom(
    (s) => {
      setWarriors(s, { c7: { 0: attackers, 1: defenders }, c12: { 1: 1 } });
      s.hands = hands;
    },
    2,
    seed,
  );
const board = (warriors: Warriors, players = 2) => ({
  s: custom((s) => setWarriors(s, warriors), players).state,
  rules,
});
const roll = (events: GameEvent[]) => {
  const e = events.find((x) => x.type === 'diceRolled');
  if (!e) throw new Error('no roll');
  return e;
};

describe('setup', () => {
  test.each([2, 3, 4])('law 5.1.3: %i players get three cards, and two play without dominance cards', (n) => {
    const { hands, deck, discard } = newSession(n).state;
    expect(hands.map((h) => h.length)).toEqual(Array(n).fill(3));
    expect(discard).toEqual([]);
    const cards = [...hands.flat(), ...deck];
    expect(new Set(cards).size).toBe(n === 2 ? 50 : 54);
    expect(cards.filter((id) => getCard(id).kind === 'dominance')).toHaveLength(n === 2 ? 0 : 4);
  });
  test('practice: everyone starts in a corner of their own and in one shared clearing', () => {
    const warriors = warriorsOf(newSession(4).state);
    const held = Object.entries(warriors).filter(([, here]) => Object.keys(here).length > 0);
    const corners = getMap('autumn').opposites.flat();
    expect(Object.fromEntries(held)).toEqual({
      [corners[0] as string]: { 0: 4 },
      [corners[1] as string]: { 1: 4 },
      [corners[2] as string]: { 2: 4 },
      [corners[3] as string]: { 3: 4 },
      c6: { 0: 2, 1: 2, 2: 2, 3: 2 },
    });
  });
});

describe('rule and movement', () => {
  test('law 2.5: the most warriors rules, a tie rules nothing, empty rules nothing', () => {
    const s = board({ c1: { 0: 2, 1: 1 }, c2: { 0: 1, 1: 1 } });
    expect([rulerOf(s, 'c1'), rulerOf(s, 'c2'), rulerOf(s, 'c3')]).toEqual([0, null, null]);
  });
  test('law 2.5: a tie between two players still loses to a third', () => {
    expect(rulerOf(board({ c7: { 0: 1, 1: 1, 2: 2 } }, 3), 'c7')).toBe(2);
  });
  test('law 4.2.1: move needs rule at either end, and a path', () => {
    const s = board({ c5: { 0: 1, 1: 1 }, c6: { 0: 1 } });
    expect(mayMove(s, 0, 'c5', 'c6')).toBe(true); // rules the destination
    expect(mayMove(s, 0, 'c6', 'c9')).toBe(true); // rules the origin
    expect(mayMove(s, 0, 'c5', 'c9')).toBe(false); // rules neither
    expect(mayMove(s, 0, 'c6', 'c12')).toBe(false); // no path
  });
  test('law 4.2: a move takes at least one warrior and no more than are there', () => {
    const s = custom((x) => setWarriors(x, { c1: { 0: 3 }, c12: { 1: 1 } }));
    for (const n of [0, 4, 1.5, -1, '2']) {
      expect(tryAct(s, 0, 'move:c1:c4', n)).toEqual({ ok: false, error: 'illegal-param' });
    }
    expect(warriorsOf(act(s, 0, 'move:c1:c4', 2).state)).toMatchObject({ c1: { 0: 1 }, c4: { 0: 2 } });
  });
});

describe('battle', () => {
  test('law 4.3.1: the defender answers off turn', () => {
    const s = act(duel(3, 3, [['anvil-fox-1'], ['ambush-mouse-1']]), 0, 'battle:c7:1');
    expect(s.state.turn.seat).toBe(0);
    expect(s.state.pending).toMatchObject([{ seat: 1, kind: 'battle.ambush' }]);
  });
  test('law 4.3.1: the ambush must match the clearing; birds match any (2.1.1)', () => {
    const s = act(
      duel(3, 3, [[], ['ambush-fox-1', 'ambush-bird-1', 'ambush-mouse-1', 'sword-mouse-1']]),
      0,
      'battle:c7:1',
    );
    expect(decisionOf(s, 1).options.map((o) => o.id)).toEqual([
      'ambush:ambush-bird-1',
      'ambush:ambush-mouse-1',
      'decline',
    ]);
  });
  test('law 4.3.1.2: an ambush deals two hits before the roll', () => {
    let s = act(duel(3, 3, [[], ['ambush-mouse-1']]), 0, 'battle:c7:1');
    s = act(s, 1, 'ambush:ambush-mouse-1');
    const events = lastEvents(s);
    expect(events.find((e) => e.type === 'piecesRemoved')).toMatchObject({
      cause: 'battle',
      pieces: [{ seat: 0, by: 1, count: 2 }],
    });
    expect(events.findIndex((e) => e.type === 'piecesRemoved')).toBeLessThan(
      events.findIndex((e) => e.type === 'diceRolled'),
    );
    expect(roll(events).hits.attacker.capped).toBeLessThanOrEqual(1); // one attacker is left
    expect(s.state.discard).toEqual(['ambush-mouse-1']);
  });
  test('law 4.3.1.2: the battle ends with no roll if no attackers are left', () => {
    let s = act(duel(2, 3, [[], ['ambush-mouse-1']]), 0, 'battle:c7:1');
    s = act(s, 1, 'ambush:ambush-mouse-1');
    expect(lastEvents(s).some((e) => e.type === 'diceRolled')).toBe(false);
    expect(s.state.board.c7?.warriors).toEqual({ 1: 3 });
  });
  test('law 4.3.1.1: a foiled ambush deals no hits, and both cards are discarded', () => {
    let s = act(duel(2, 3, [['ambush-bird-1'], ['ambush-mouse-1']]), 0, 'battle:c7:1');
    s = act(s, 1, 'ambush:ambush-mouse-1');
    expect(s.state.pending).toMatchObject([{ seat: 0, kind: 'battle.foil' }]);
    s = act(s, 0, 'ambush:ambush-bird-1');
    const events = lastEvents(s);
    const beforeRoll = events.slice(
      0,
      events.findIndex((e) => e.type === 'diceRolled'),
    );
    expect(beforeRoll.some((e) => e.type === 'piecesRemoved')).toBe(false);
    expect(s.state.discard.toSorted()).toEqual(['ambush-bird-1', 'ambush-mouse-1']);
  });
  test('law 4.3.3: attacker deals the higher roll, defender the lower, each capped by own warriors', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = act(duel(1, 2, [[], []], seed), 0, 'battle:c7:1');
      const { dice, hits } = roll(lastEvents(s));
      expect(hits.attacker).toEqual({
        rolled: Math.max(...dice),
        capped: Math.min(1, Math.max(...dice)),
        extra: 0,
      });
      expect(hits.defender).toEqual({
        rolled: Math.min(...dice),
        capped: Math.min(2, Math.min(...dice)),
        extra: 0,
      });
    }
  });
  test('law 4.3.6: hits land together, so a side that is wiped out still deals its own', () => {
    const bothFell = Array.from({ length: 200 }, (_, i) =>
      act(duel(1, 1, [[], []], i + 1), 0, 'battle:c7:1'),
    ).some((s) => Object.keys(s.state.board.c7?.warriors ?? {}).length === 0);
    expect(bothFell).toBe(true);
  });
});

describe('cards and winning', () => {
  test('law 2.1: an empty deck is reshuffled from the discard pile at once', () => {
    let s = custom((x) => {
      x.deck = ['anvil-fox-1'];
      x.discard = ['root-tea-fox-1', 'sword-mouse-1'];
    });
    s = act(s, 0, 'draw');
    expect(s.state.hands[0]).toContain('anvil-fox-1');
    expect(s.state.deck.toSorted()).toEqual(['root-tea-fox-1', 'sword-mouse-1']);
    expect(s.state.discard).toEqual([]);
  });
  test('law 2.1: a card discarded while both piles are empty becomes the deck, and that is a barrier', () => {
    let s = custom((x) => {
      setWarriors(x, { c7: { 0: 2, 1: 3 } });
      x.hands = [[], ['ambush-mouse-1']];
      x.deck = [];
    });
    s = act(act(s, 0, 'battle:c7:1'), 1, 'ambush:ambush-mouse-1');
    expect(s.state).toMatchObject({ deck: ['ambush-mouse-1'], discard: [] });
    const events = lastEvents(s);
    const played = events.findIndex((e) => e.type === 'cardMoved');
    expect(events[played + 1]).toEqual({ type: 'deckShuffled', order: ['ambush-mouse-1'] });
    expect(events.some((e) => e.type === 'diceRolled')).toBe(false);
    expect(undoStatus(s, 1).mode).toBe('ask');
  });
  test('law 3.1: winning is immediate and ends every decision', () => {
    let s = duel(2, 3, [[], ['ambush-mouse-1']]);
    s = {
      ...s,
      state: { ...s.state, seats: s.state.seats.map((p, i) => ({ ...p, score: i === 1 ? 29 : 0 })) },
    };
    s = act(act(s, 0, 'battle:c7:1'), 1, 'ambush:ambush-mouse-1');
    expect(s.state).toMatchObject({ winners: [1], pending: [], stack: [] });
    expect(lastEvents(s).at(-1)?.type).toBe('gameWon');
  });
  test('law 3.1.1: on a simultaneous finish the current player comes first', () => {
    for (let seed = 1; seed <= 200; seed++) {
      let s = duel(3, 3, [[], []], seed);
      s = { ...s, state: { ...s.state, seats: s.state.seats.map((p) => ({ ...p, score: 29 })) } };
      s = act(s, 0, 'battle:c7:1');
      const { hits } = roll(lastEvents(s));
      if (hits.attacker.capped && hits.defender.capped) return expect(s.state.winners).toEqual([0]);
    }
    throw new Error('no seed gave hits on both sides');
  });
});
