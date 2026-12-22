import { describe, expect, test } from 'vitest';
import { type GameEvent, type GameState, undoStatus } from '../src/index.ts';
import { mayMove, rulerOf } from '../src/rules/queries.ts';
import { act, custom, decisionOf, lastEvents, tryAct } from './helpers.ts';

/** One clearing (mouse), attacker is seat 0. Hands are set, supplies are not adjusted. */
const duel = (attackers: number, defenders: number, hands: [string[], string[]], seed = 1) =>
  custom(
    (s) => {
      s.warriors = { mid: { 0: attackers, 1: defenders }, nw: {}, ne: {}, sw: {}, se: { 1: 1 } };
      s.hands = hands;
    },
    2,
    seed,
  );
const board = (warriors: GameState['warriors']) =>
  custom((s) => {
    s.warriors = warriors;
  }).state;
const roll = (events: GameEvent[]) => {
  const e = events.find((x) => x.type === 'diceRolled');
  if (!e) throw new Error('no roll');
  return e;
};

describe('rule and movement', () => {
  test('law 2.5: the most warriors rules, a tie rules nothing, empty rules nothing', () => {
    const s = board({ nw: { 0: 2, 1: 1 }, ne: { 0: 1, 1: 1 }, mid: {}, sw: {}, se: {} });
    expect([rulerOf(s, 'nw'), rulerOf(s, 'ne'), rulerOf(s, 'mid')]).toEqual([0, null, null]);
  });
  test('law 2.5: a tie between two players still loses to a third', () => {
    const s = custom((x) => {
      x.warriors = { mid: { 0: 1, 1: 1, 2: 2 } };
    }, 3).state;
    expect(rulerOf(s, 'mid')).toBe(2);
  });
  test('law 4.2.1: move needs rule at either end, and a path', () => {
    const s = board({ nw: { 0: 1, 1: 1 }, mid: { 0: 1 }, sw: {}, ne: { 1: 1 }, se: {} });
    expect(mayMove(s, 0, 'nw', 'mid')).toBe(true); // rules the destination
    expect(mayMove(s, 0, 'mid', 'sw')).toBe(true); // rules the origin
    expect(mayMove(s, 0, 'nw', 'sw')).toBe(false); // rules neither
    expect(mayMove(s, 0, 'nw', 'se')).toBe(false); // no path
  });
  test('law 4.2: a move takes at least one warrior and no more than are there', () => {
    const s = custom((x) => {
      x.warriors = { nw: { 0: 3 }, ne: {}, mid: {}, sw: {}, se: { 1: 1 } };
    });
    for (const n of [0, 4, 1.5, -1, '2']) {
      expect(tryAct(s, 0, 'move:nw:mid', n)).toEqual({ ok: false, error: 'illegal-param' });
    }
    expect(act(s, 0, 'move:nw:mid', 2).state.warriors).toMatchObject({ nw: { 0: 1 }, mid: { 0: 2 } });
  });
});

describe('battle', () => {
  test('law 4.3.1: the defender answers off turn', () => {
    const s = act(duel(3, 3, [['plain-fox-1'], ['ambush-mouse-1']]), 0, 'battle:mid:1');
    expect(s.state.turn.seat).toBe(0);
    expect(s.state.pending).toMatchObject([{ seat: 1, kind: 'battle.ambush' }]);
  });
  test('law 4.3.1: the ambush must match the clearing; birds match any (2.1.1)', () => {
    const s = act(
      duel(3, 3, [[], ['ambush-fox-1', 'ambush-bird-1', 'ambush-mouse-1', 'plain-mouse-1']]),
      0,
      'battle:mid:1',
    );
    expect(decisionOf(s, 1).options.map((o) => o.id)).toEqual([
      'play:ambush-bird-1',
      'play:ambush-mouse-1',
      'decline',
    ]);
  });
  test('law 4.3.1.2: an ambush deals two hits before the roll', () => {
    let s = act(duel(3, 3, [[], ['ambush-mouse-1']]), 0, 'battle:mid:1');
    s = act(s, 1, 'play:ambush-mouse-1');
    const events = lastEvents(s);
    expect(events.find((e) => e.type === 'warriorsRemoved')).toMatchObject({ seat: 0, actor: 1, count: 2 });
    expect(events.findIndex((e) => e.type === 'warriorsRemoved')).toBeLessThan(
      events.findIndex((e) => e.type === 'diceRolled'),
    );
    expect(roll(events).hits.attacker.capped).toBeLessThanOrEqual(1); // one attacker is left
    expect(s.state.discard).toEqual(['ambush-mouse-1']);
  });
  test('law 4.3.1.2: the battle ends with no roll if no attackers are left', () => {
    let s = act(duel(2, 3, [[], ['ambush-mouse-1']]), 0, 'battle:mid:1');
    s = act(s, 1, 'play:ambush-mouse-1');
    expect(lastEvents(s).some((e) => e.type === 'diceRolled')).toBe(false);
    expect(s.state.warriors.mid).toEqual({ 1: 3 });
  });
  test('law 4.3.1.1: a foiled ambush deals no hits, and both cards are discarded', () => {
    let s = act(duel(2, 3, [['ambush-bird-1'], ['ambush-mouse-1']]), 0, 'battle:mid:1');
    s = act(s, 1, 'play:ambush-mouse-1');
    expect(s.state.pending).toMatchObject([{ seat: 0, kind: 'battle.foil' }]);
    s = act(s, 0, 'play:ambush-bird-1');
    const events = lastEvents(s);
    const beforeRoll = events.slice(
      0,
      events.findIndex((e) => e.type === 'diceRolled'),
    );
    expect(beforeRoll.some((e) => e.type === 'warriorsRemoved')).toBe(false);
    expect(s.state.discard.toSorted()).toEqual(['ambush-bird-1', 'ambush-mouse-1']);
  });
  test('law 4.3.3: attacker deals the higher roll, defender the lower, each capped by own warriors', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = act(duel(1, 2, [[], []], seed), 0, 'battle:mid:1');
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
      act(duel(1, 1, [[], []], i + 1), 0, 'battle:mid:1'),
    ).some((s) => Object.keys(s.state.warriors.mid ?? {}).length === 0);
    expect(bothFell).toBe(true);
  });
});

describe('cards and winning', () => {
  test('law 2.1: an empty deck is reshuffled from the discard pile at once', () => {
    let s = custom((x) => {
      x.deck = ['plain-fox-1'];
      x.discard = ['plain-fox-2', 'plain-mouse-1'];
    });
    s = act(s, 0, 'draw');
    expect(s.state.hands[0]).toContain('plain-fox-1');
    expect(s.state.deck.toSorted()).toEqual(['plain-fox-2', 'plain-mouse-1']);
    expect(s.state.discard).toEqual([]);
  });
  test('law 2.1: a card discarded while both piles are empty becomes the deck, and that is a barrier', () => {
    let s = custom((x) => {
      x.warriors = { mid: { 0: 2, 1: 3 }, nw: {}, ne: {}, sw: {}, se: {} };
      x.hands = [[], ['ambush-mouse-1']];
      x.deck = [];
    });
    s = act(act(s, 0, 'battle:mid:1'), 1, 'play:ambush-mouse-1');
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
      state: { ...s.state, seats: s.state.seats.map((p, i) => ({ ...p, score: i === 1 ? 9 : 0 })) },
    };
    s = act(act(s, 0, 'battle:mid:1'), 1, 'play:ambush-mouse-1');
    expect(s.state).toMatchObject({ winners: [1], pending: [], stack: [] });
    expect(lastEvents(s).at(-1)?.type).toBe('gameWon');
  });
  test('law 3.1.1: on a simultaneous finish the current player comes first', () => {
    for (let seed = 1; seed <= 200; seed++) {
      let s = duel(3, 3, [[], []], seed);
      s = { ...s, state: { ...s.state, seats: s.state.seats.map((p) => ({ ...p, score: 9 })) } };
      s = act(s, 0, 'battle:mid:1');
      const { hits } = roll(lastEvents(s));
      if (hits.attacker.capped && hits.defender.capped) return expect(s.state.winners).toEqual([0]);
    }
    throw new Error('no seed gave hits on both sides');
  });
});
