import { type Decision, validParam } from '@root/engine';
import { describe, expect, test } from 'vitest';
import { act, decisionOf, newGame } from '../test/fixtures.ts';
import { type Draft, emptyDraft, type Gesture, marksFor, perform, stageOf, toIntent } from './choose.ts';

function play(d: Decision, ...gestures: Gesture[]) {
  let draft: Draft = emptyDraft;
  let chosen: ReturnType<typeof perform>['chosen'];
  for (const g of gestures) ({ draft, chosen } = perform(d, draft, g));
  return { draft, chosen, stage: stageOf(d, draft) };
}
const pick = (picks: Record<string, string>): Gesture => ({ type: 'pick', picks });
const at = (clearing: string): Gesture => ({ type: 'clearing', clearing });
const confirm: Gesture = { type: 'confirm' };

/** Ana rules two clearings next to each other, and shares a third with both others. */
const threePlayers = newGame(3, (s) => {
  const warriors = { c1: { 0: 3 }, c2: { 0: 2 }, c4: { 0: 1, 1: 1, 2: 1 }, c12: { 1: 2 } };
  for (const [at, clearing] of Object.entries(s.board)) {
    clearing.warriors = { ...warriors[at as keyof typeof warriors] };
  }
});
const turn = decisionOf(threePlayers);

describe('moving', () => {
  test('pick from, to and a number', () => {
    const start = play(turn, pick({ action: 'move' }));
    expect(start.stage).toMatchObject({ at: 'choose', facet: 'from' });
    expect([...marksFor(turn, start.draft).legal].sort()).toEqual(['c1', 'c2', 'c4']);

    const from = play(turn, pick({ action: 'move' }), at('c1'));
    expect(from.stage).toMatchObject({ at: 'choose', facet: 'to' });
    expect(marksFor(turn, from.draft)).toMatchObject({ from: 'c1', legal: new Set(['c2', 'c4', 'c5']) });

    const to = play(turn, pick({ action: 'move' }), at('c1'), at('c5'));
    expect(to.stage).toMatchObject({ at: 'amount', value: 1, param: { min: 1, max: 3 } });
    expect(marksFor(turn, to.draft)).toMatchObject({ from: 'c1', to: 'c5' });

    const { chosen, draft } = play(
      turn,
      pick({ action: 'move' }),
      at('c1'),
      at('c5'),
      { type: 'amount', value: 2 },
      confirm,
    );
    expect(chosen).toEqual({ optionId: 'move:c1:c5', param: 2 });
    expect(draft).toEqual(emptyDraft);
  });

  test.each([
    [0, 1],
    [99, 3],
    [2.4, 2],
  ])('an amount of %d is kept within the limits', (value, expected) => {
    const r = play(
      turn,
      pick({ from: 'clearing:c1', to: 'clearing:c5' }),
      { type: 'amount', value },
      confirm,
    );
    expect(r.chosen?.param).toBe(expected);
    const option = turn.options.find((o) => o.id === 'move:c1:c5');
    expect(validParam(option?.param, r.chosen?.param)).toBe(true);
  });

  test('a clearing that is not a legal place changes nothing', () => {
    const before = play(turn, pick({ action: 'move' }), at('c1'));
    expect(perform(turn, before.draft, at('c12'))).toEqual({ draft: before.draft });
  });

  test('one gesture can fix everything, as dropping a piece will', () => {
    const drop = pick({ subject: 'warrior:0', from: 'clearing:c1', to: 'clearing:c4' });
    expect(play(turn, drop).stage).toMatchObject({ at: 'amount', option: { id: 'move:c1:c4' } });
  });
});

describe('battling', () => {
  test('asks whom to battle when there is more than one enemy', () => {
    const { stage } = play(turn, pick({ action: 'battle' }));
    expect(stage).toMatchObject({ at: 'choose', facet: 'target' });
    expect(play(turn, pick({ action: 'battle' }), pick({ target: '2' }), confirm).chosen).toEqual({
      optionId: 'battle:c4:2',
    });
  });

  test('with only one possible battle, it still has to be confirmed', () => {
    const d = decisionOf(newGame(2));
    const { stage, chosen } = play(d, pick({ action: 'battle' }));
    expect(chosen).toBeUndefined();
    expect(stage).toMatchObject({ at: 'confirm', option: { id: 'battle:c6:1' } });
  });
});

describe('starting from the board', () => {
  test('a clearing shows what can be done there', () => {
    const { stage } = play(turn, at('c1'));
    expect(stage).toMatchObject({ at: 'look', clearing: 'c1' });
    expect(stage.at === 'look' && stage.choices.map((c) => c.picks)).toEqual([
      { action: 'move', from: 'clearing:c1' },
      { action: 'move', to: 'clearing:c1' },
      { action: 'recruit', to: 'clearing:c1' },
    ]);
  });
  test('clicking it again closes it', () => {
    expect(play(turn, at('c1'), at('c1')).stage).toEqual({ at: 'start' });
  });
  test('carries on from there', () => {
    const { stage } = play(turn, at('c1'), pick({ action: 'move', from: 'clearing:c1' }), at('c4'));
    expect(stage).toMatchObject({ at: 'amount', option: { id: 'move:c1:c4' } });
  });
});

describe('changing your mind', () => {
  test('cancel forgets everything', () => {
    expect(play(turn, pick({ action: 'move' }), at('c1'), { type: 'cancel' }).stage).toEqual({ at: 'start' });
  });
  test('back takes off one step', () => {
    const { stage } = play(turn, pick({ action: 'move' }), at('c1'), { type: 'back' });
    expect(stage).toMatchObject({ at: 'choose', facet: 'from' });
  });
  test('a draft for an earlier decision is ignored', () => {
    const { draft } = play(turn, pick({ action: 'move' }), at('c1'), at('c5'));
    const later = decisionOf(act(threePlayers, 'recruit'));
    expect(stageOf(later, draft)).toEqual({ at: 'start' });
    expect(perform(later, draft, confirm).chosen).toBeUndefined();
  });
});

describe('at once', () => {
  test.each(['draw', 'recruit', 'end'])('%s needs no further choice', (action) => {
    expect(play(turn, pick({ action })).chosen).toEqual({ optionId: action });
  });
  test('an action that is not on offer does nothing', () => {
    const d = decisionOf(
      newGame(2, (s) => {
        for (const seat of s.seats) seat.supply.warrior = 0;
      }),
    );
    expect(d.unavailable.map((u) => u.action)).toContain('recruit');
    expect(play(d, pick({ action: 'recruit' }))).toMatchObject({ chosen: undefined, stage: { at: 'start' } });
  });
  test('confirming before anything is chosen does nothing', () => {
    expect(play(turn, confirm).chosen).toBeUndefined();
  });
});

test('an intent names the decision it was made for', () => {
  expect(toIntent(turn, { optionId: 'draw' })).toEqual({
    decisionId: turn.id,
    optionId: 'draw',
  });
});
