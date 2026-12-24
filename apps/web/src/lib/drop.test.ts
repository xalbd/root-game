import type { Decision, Option } from '@root/engine';
import { describe, expect, test } from 'vitest';
import { act, allianceGame, decisionOf, newGame, realGame, vagabondGame } from '../test/fixtures.ts';
import { emptyDraft, perform, stageOf, thingOf } from './choose.ts';
import {
  actionSpot,
  amountsOf,
  DISCARD,
  droppedOn,
  type Grab,
  isOnlyForBoard,
  MAP,
  type Spot,
  spotsFor,
} from './drop.ts';
import { warningFor } from './warning.ts';

const drop = (d: Decision, grab: Grab, spot: Spot, draft = emptyDraft, amount?: number) => {
  const ids = droppedOn(d, grab, spot);
  const g = amount === undefined ? { ids } : { ids, amount };
  const r = perform(d, draft, { type: 'drop', ...g }, warningFor(undefined));
  return { ...r, stage: stageOf(d, r.draft) };
};
const spots = (d: Decision, grab: Grab) => [...spotsFor(d, grab)].sort();
const warriors = (seat: number, from: string): Grab => ({ thing: `warrior:${seat}`, from });
const card = (id: string): Grab => ({ thing: `card:${id}`, from: null });

describe('warriors', () => {
  /** Ana can leave c1 and c4, and shares c4 with both others. */
  const turn = decisionOf(
    newGame(3, (s) => {
      const pieces = { c1: { 0: 3 }, c4: { 0: 1, 1: 1, 2: 1 } };
      for (const [at, clearing] of Object.entries(s.board))
        clearing.warriors = { ...pieces[at as keyof typeof pieces] };
    }),
  );

  test('can go next door, and dropping several asks how many', () => {
    expect(spots(turn, warriors(0, 'clearing:c1'))).toEqual(['clearing:c2', 'clearing:c4', 'clearing:c5']);
    const { stage, chosen } = drop(turn, warriors(0, 'clearing:c1'), 'clearing:c5');
    expect(chosen).toBeUndefined();
    expect(stage).toMatchObject({ at: 'amount', option: { id: 'move:c1:c5' } });
  });
  test('with a number chosen while holding them, that many go at once', () => {
    const own = warriors(0, 'clearing:c1');
    expect(amountsOf(turn, own)).toEqual({ min: 1, max: 3 });
    expect(amountsOf(turn, warriors(0, 'clearing:c4'))).toBeNull();
    const sent = (amount: number) => drop(turn, own, 'clearing:c5', emptyDraft, amount).chosen;
    expect(sent(2)).toEqual({ optionId: 'move:c1:c5', param: 2 });
    // Never more than the engine offered.
    expect(sent(9)).toEqual({ optionId: 'move:c1:c5', param: 3 });
  });
  test('a single one goes at once', () => {
    expect(drop(turn, warriors(0, 'clearing:c4'), 'clearing:c1').chosen).toEqual({
      optionId: 'move:c4:c1',
      param: 1,
    });
  });
  test('dropped on an enemy they share a clearing with, they battle, but only once confirmed', () => {
    const own = warriors(0, 'clearing:c4');
    expect(spots(turn, own)).toEqual(expect.arrayContaining(['clearing:c4/1', 'clearing:c4/2', 'seat:2']));
    for (const spot of ['clearing:c4/2', 'seat:2']) {
      const { stage, chosen } = drop(turn, own, spot);
      expect(chosen).toBeUndefined();
      expect(stage).toMatchObject({ at: 'confirm', option: { id: 'battle:c4:2' } });
    }
  });
  test("other players' can't be moved", () => {
    expect(spots(turn, warriors(1, 'clearing:c4'))).toEqual([]);
  });
  test('dropping them where they can not go changes nothing', () => {
    expect(drop(turn, warriors(0, 'clearing:c1'), 'clearing:c12')).toMatchObject({
      draft: { steps: [] },
      stage: { at: 'start' },
    });
  });
});

test('cards go to a column of the Decree, or to the panel, which asks for the column', () => {
  let game = realGame();
  while (decisionOf(game).seat !== 1) {
    const d = decisionOf(game);
    const o = d.options.find((x) => ['end', 'endDaylight', 'done'].includes(x.action)) ?? d.options.at(-1);
    game = act(
      game,
      o?.id ?? '',
      o?.param?.type === 'subset' ? o.param.of.slice(0, o.param.size) : undefined,
    );
  }
  const d = decisionOf(game);
  expect(d.kind).toBe('eyrie.add');
  const id = game.state.hands[1]?.[0] ?? '';
  expect(spots(d, card(id))).toEqual(
    expect.arrayContaining(['pile:battle:1', 'pile:build:1', 'pile:move:1', 'pile:recruit:1', 'seat:1']),
  );
  expect(drop(d, card(id), 'pile:move:1').chosen).toEqual({ optionId: `add:move:${id}` });
  const { stage, chosen } = drop(d, card(id), 'seat:1');
  expect(chosen).toBeUndefined();
  expect(stage).toMatchObject({ at: 'choose', facet: 'to' });
});

describe('the Marquise', () => {
  const hand = ['anvil-fox-1', 'ambush-bird-1', 'root-tea-mouse-1'];
  let game = realGame((s) => {
    s.deck = [...s.deck, ...s.hands.flat()].filter((x) => !hand.includes(x));
    s.hands[0] = hand;
    s.hands[1] = s.deck.splice(0, 3);
  });
  while (decisionOf(game).kind !== 'marquise.daylight' && decisionOf(game).options.length === 1)
    game = act(game, decisionOf(game).options[0]?.id ?? '');
  const craft = decisionOf(game);

  test('crafts by dropping a card on their own panel, not on the discard pile', () => {
    const made = craft.options.filter((o) => o.action === 'craft').map((o) => o.subject);
    for (const subject of made) {
      const thing = card(subject?.type === 'card' ? subject.card : '');
      expect(spots(craft, thing)).toContain('seat:0');
      expect(droppedOn(craft, thing, DISCARD).every((id) => !id.startsWith('craft'))).toBe(true);
    }
  });
  test('recruits everywhere by dropping warriors on the map, and builds by dropping a building', () => {
    expect(spots(craft, warriors(0, 'supply:0'))).toEqual([MAP]);
    const sawmill = { thing: 'piece:building:sawmill:0', from: 'supply:0' };
    const { options } = craft;
    const isSawmill = (o: Option) => o.subject?.type === 'piece' && o.subject.name === 'sawmill';
    const places = new Set(options.filter(isSawmill).map((o) => o.to && thingOf(o.to)));
    expect(places.size).toBeGreaterThan(0);
    expect(spots(craft, sawmill)).toEqual([...places].sort());
  });
  test('a bird card goes to the discard pile for an extra action, or to a sawmill to overwork', () => {
    expect(spots(craft, card('ambush-bird-1'))).toEqual([
      actionSpot('extraAction'),
      actionSpot('overwork'),
      'clearing:c1',
      DISCARD,
    ]);
    const { chosen } = drop(craft, card('ambush-bird-1'), 'clearing:c1');
    expect(chosen).toEqual({ optionId: 'overwork:c1:ambush-bird-1' });
  });
});

test("the Vagabond's pawn moves, battles and gives cards away", () => {
  const hand = ['anvil-fox-1', 'root-tea-mouse-1', 'root-tea-rabbit-1'];
  const start = vagabondGame('thief', (s) => {
    s.deck = [...s.deck, ...s.hands.flat()].filter((x) => !hand.includes(x));
    s.hands = [hand, ...s.hands.slice(1).map(() => s.deck.splice(0, 3))];
  });
  const slip = decisionOf(start);
  const inForest = { thing: 'pawn:0', from: 'forest:D' };
  expect(spots(slip, inForest)).toEqual([
    'clearing:c5',
    'clearing:c6',
    'clearing:c9',
    'forest:B',
    'forest:G',
  ]);

  const there = act(start, drop(slip, inForest, 'clearing:c5').chosen?.optionId ?? '');
  const d = decisionOf(there);
  const pawn = { thing: 'pawn:0', from: 'clearing:c5' };
  expect(spots(d, pawn)).toEqual(['clearing:c1', 'clearing:c5/1', 'clearing:c6', 'clearing:c9', 'seat:1']);
  expect(drop(d, pawn, 'clearing:c5/1').stage).toMatchObject({
    at: 'confirm',
    option: { id: 'battle:c5:1' },
  });
  // Clearing c5 is a mouse clearing, and an item has to be chosen too.
  expect(spots(d, card('anvil-fox-1'))).not.toContain('seat:1');
  expect(drop(d, card('root-tea-mouse-1'), 'seat:1').stage).toMatchObject({
    at: 'spread',
    option: { id: 'aid:1:root-tea-mouse-1' },
  });
});

test('an item goes where its action happens', () => {
  const start = vagabondGame('thief');
  const there = act(
    start,
    drop(decisionOf(start), { thing: 'pawn:0', from: 'forest:D' }, 'clearing:c6').chosen?.optionId ?? '',
  );
  const d = decisionOf(there);
  const item = (kind: string) => ({ thing: `item:start-${kind}:${kind}`, from: 'items:0' });
  expect(spots(d, item('torch'))).toContain('clearing:c6');
  expect(drop(d, item('torch'), 'clearing:c6').chosen?.optionId).toBe('explore');
  expect(spots(d, item('boot'))).toContain('clearing:c5');
});

test('an ambush goes to the battle, or on the discard pile', () => {
  const game = newGame(2, (s) => {
    s.hands[1] = ['ambush-fox-1'];
  });
  const d = decisionOf(act(game, 'battle:c6:1'));
  expect(spots(d, card('ambush-fox-1'))).toEqual(['action:ambush', 'discard']);
});

test('sympathy goes from the panel to the map', () => {
  const d = decisionOf(allianceGame(['anvil-fox-1', 'root-tea-mouse-1', 'root-tea-rabbit-1']));
  const token = { thing: 'piece:token:sympathy:0', from: 'supply:0' };
  expect(spots(d, token)).toHaveLength(d.options.filter((o) => o.id.startsWith('spread:')).length);
  expect(drop(d, token, 'clearing:c2').chosen).toMatchObject({ optionId: 'spread:c2' });
});

test('dragging replaces an action it has nothing to do with', () => {
  const d = decisionOf(newGame(2));
  const [o] = d.options.filter((x) => x.action === 'move');
  if (o?.from?.at !== 'clearing' || o.to?.at !== 'clearing') throw new Error('no move');
  const started = { ...emptyDraft, decisionId: d.id, steps: [{ action: 'battle' }] };
  // Nothing in a battle moves, so what was dragged wins.
  const { stage, chosen } = drop(
    d,
    warriors(0, `clearing:${o.from.clearing}`),
    `clearing:${o.to.clearing}`,
    started,
  );
  expect(chosen?.optionId ?? (stage.at === 'amount' && stage.option.id)).toBe(o.id);
});

test('a piece that can only go to its own board needs no second question', () => {
  const relic: Grab = { thing: 'piece:token:figure-2:0', from: 'clearing:c1' };
  const subject = { type: 'piece', seat: 0, kind: 'token', name: 'figure-2' } as const;
  const option = (id: string, to: Option['to']): Option => ({
    ...{ id, action: id, label: id, subject, to },
    from: { at: 'clearing', clearing: 'c1' },
  });
  const recover = option('recover', { at: 'box', seat: 0, box: 'relics' });
  const d = { ...decisionOf(realGame()), seat: 0 };
  expect(isOnlyForBoard({ ...d, options: [recover] }, relic)).toBe(true);
  const move = option('move', { at: 'clearing', clearing: 'c2' });
  expect(isOnlyForBoard({ ...d, options: [recover, move] }, relic)).toBe(false);
});
