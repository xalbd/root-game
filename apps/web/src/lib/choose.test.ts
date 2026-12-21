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

/** Ana rules two clearings next to each other, and shares the middle with both others. */
const threePlayers = newGame(3, (s) => {
  s.warriors = { nw: { 0: 3 }, ne: { 0: 2 }, mid: { 0: 1, 1: 1, 2: 1 }, sw: {}, se: { 1: 2 } };
});
const turn = decisionOf(threePlayers);

describe('moving', () => {
  test('pick from, to and a number', () => {
    const start = play(turn, pick({ action: 'move' }));
    expect(start.stage).toMatchObject({ at: 'choose', facet: 'from' });
    expect([...marksFor(turn, start.draft).legal].sort()).toEqual(['mid', 'ne', 'nw']);

    const from = play(turn, pick({ action: 'move' }), at('nw'));
    expect(from.stage).toMatchObject({ at: 'choose', facet: 'to' });
    expect(marksFor(turn, from.draft)).toMatchObject({ from: 'nw', legal: new Set(['ne', 'mid', 'sw']) });

    const to = play(turn, pick({ action: 'move' }), at('nw'), at('sw'));
    expect(to.stage).toMatchObject({ at: 'amount', value: 1, param: { min: 1, max: 3 } });
    expect(marksFor(turn, to.draft)).toMatchObject({ from: 'nw', to: 'sw' });

    const { chosen, draft } = play(
      turn,
      pick({ action: 'move' }),
      at('nw'),
      at('sw'),
      { type: 'amount', value: 2 },
      confirm,
    );
    expect(chosen).toEqual({ optionId: 'move:nw:sw', param: 2 });
    expect(draft).toEqual(emptyDraft);
  });

  test.each([
    [0, 1],
    [99, 3],
    [2.4, 2],
  ])('an amount of %d is kept within the limits', (value, expected) => {
    const r = play(
      turn,
      pick({ from: 'clearing:nw', to: 'clearing:sw' }),
      { type: 'amount', value },
      confirm,
    );
    expect(r.chosen?.param).toBe(expected);
    const option = turn.options.find((o) => o.id === 'move:nw:sw');
    expect(validParam(option?.param, r.chosen?.param)).toBe(true);
  });

  test('a clearing that is not a legal place changes nothing', () => {
    const before = play(turn, pick({ action: 'move' }), at('nw'));
    expect(perform(turn, before.draft, at('se'))).toEqual({ draft: before.draft });
  });

  test('one gesture can fix everything, as dropping a piece will', () => {
    const drop = pick({ subject: 'warrior:0', from: 'clearing:nw', to: 'clearing:mid' });
    expect(play(turn, drop).stage).toMatchObject({ at: 'amount', option: { id: 'move:nw:mid' } });
  });
});

describe('battling', () => {
  test('asks whom to battle when there is more than one enemy', () => {
    const { stage } = play(turn, pick({ action: 'battle' }));
    expect(stage).toMatchObject({ at: 'choose', facet: 'target' });
    expect(play(turn, pick({ action: 'battle' }), pick({ target: '2' }), confirm).chosen).toEqual({
      optionId: 'battle:mid:2',
    });
  });

  test('with only one possible battle, it still has to be confirmed', () => {
    const d = decisionOf(newGame(2));
    const { stage, chosen } = play(d, pick({ action: 'battle' }));
    expect(chosen).toBeUndefined();
    expect(stage).toMatchObject({ at: 'confirm', option: { id: 'battle:mid:1' } });
  });
});

describe('starting from the board', () => {
  test('a clearing shows what can be done there', () => {
    const { stage } = play(turn, at('nw'));
    expect(stage).toMatchObject({ at: 'look', clearing: 'nw' });
    expect(stage.at === 'look' && stage.choices.map((c) => c.picks)).toEqual([
      { action: 'move', from: 'clearing:nw' },
      { action: 'move', to: 'clearing:nw' },
      { action: 'recruit', to: 'clearing:nw' },
    ]);
  });
  test('clicking it again closes it', () => {
    expect(play(turn, at('nw'), at('nw')).stage).toEqual({ at: 'start' });
  });
  test('carries on from there', () => {
    const { stage } = play(turn, at('nw'), pick({ action: 'move', from: 'clearing:nw' }), at('mid'));
    expect(stage).toMatchObject({ at: 'amount', option: { id: 'move:nw:mid' } });
  });
});

describe('changing your mind', () => {
  test('cancel forgets everything', () => {
    expect(play(turn, pick({ action: 'move' }), at('nw'), { type: 'cancel' }).stage).toEqual({ at: 'start' });
  });
  test('back takes off one step', () => {
    const { stage } = play(turn, pick({ action: 'move' }), at('nw'), { type: 'back' });
    expect(stage).toMatchObject({ at: 'choose', facet: 'from' });
  });
  test('a draft for an earlier decision is ignored', () => {
    const { draft } = play(turn, pick({ action: 'move' }), at('nw'), at('sw'));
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
        for (const seat of s.seats) seat.supply = 0;
      }),
    );
    expect(d.unavailable.map((u) => u.action)).toContain('recruit');
    expect(play(d, pick({ action: 'recruit' }))).toMatchObject({ chosen: undefined, stage: { at: 'start' } });
  });
  test('confirming before anything is chosen does nothing', () => {
    expect(play(turn, confirm).chosen).toBeUndefined();
  });
});

test('an intent names the decision and the version it was made for', () => {
  expect(toIntent(turn, 7, { optionId: 'draw' })).toEqual({
    decisionId: turn.id,
    expectedVersion: 7,
    optionId: 'draw',
  });
});
