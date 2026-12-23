import { type Decision, type Option, viewFor } from '@root/engine';
import { expect, test } from 'vitest';
import { decisionOf, realGame } from '../test/fixtures.ts';
import { clearingThing, type Draft, emptyDraft, type Gesture, perform, thingOf } from './choose.ts';
import { lastMistake, whyNotThere } from './whyNot.ts';

const place = (clearing: string) => ({ at: 'clearing', clearing }) as const;
const sawmill = { type: 'piece', seat: 0, kind: 'building', name: 'sawmill' } as const;
const build = (at: string): Option => ({
  id: at,
  action: 'build',
  label: 'Build',
  subject: sawmill,
  from: { at: 'supply', seat: 0 },
  to: place(at),
});
const move = (from: string, to: string): Option => ({
  id: `${from}:${to}`,
  action: 'move',
  label: 'Move',
  subject: { type: 'warrior', seat: 0 },
  from: place(from),
  to: place(to),
});
const d: Decision = {
  id: 'q',
  seat: 0,
  kind: 'test',
  lawRef: '1',
  prompt: '',
  unavailable: [],
  options: [build('c1'), build('c2'), move('c1', 'c2'), move('c1', 'c5')],
  refused: [
    { action: 'build', piece: 'sawmill', at: 'c4', reason: 'full', lawRef: '2.2.3' },
    { action: 'move', from: 'c1', at: 'c4', reason: 'rule', lawRef: '4.2.1' },
    { action: 'move', from: 'c3', reason: 'nobody', lawRef: '4.2' },
    { action: 'move', reason: 'far', lawRef: '4.2' },
  ],
};
const play = (...gestures: Gesture[]) => {
  let draft: Draft = emptyDraft;
  for (const g of gestures) ({ draft } = perform(d, draft, g, () => null));
  return lastMistake(d, draft)?.why?.reason ?? null;
};
const at = (id: string): Gesture => ({ type: 'thing', thing: clearingThing(id) });
const pick = (action: string): Gesture => ({ type: 'pick', picks: { action } });

test('says why a clicked clearing will not do', () => {
  expect(play(pick('build'), at('c4'))).toBe('full');
  expect(play(pick('build'), at('c4'), { type: 'cancel' })).toBeNull();
  expect(play(pick('move'), at('c3'))).toBe('far'); // both moves leave from c1, so only their end is asked
  expect(play(pick('move'), at('c4'))).toBe('rule');
  expect(play(pick('move'), at('c12'))).toBe('far');
});

test('says why a clearing is not where a move to a known place can start', () => {
  const two = { ...d, options: [...d.options, move('c2', 'c5')] };
  let draft: Draft = emptyDraft;
  for (const g of [pick('move'), at('c5'), at('c9')]) ({ draft } = perform(two, draft, g, () => null));
  expect(lastMistake(two, draft)?.why?.reason).toBe('far');
});

test('what was picked up stays so after a click that is no use, with the reason', () => {
  const token = { type: 'thing', thing: thingOf(sawmill) } as const;
  const { draft } = perform(d, perform(d, emptyDraft, token, () => null).draft, at('c4'), () => null);
  expect(draft.look).toBe(token.thing);
  expect(lastMistake(d, draft)?.why?.reason).toBe('full');
});

test('says why what is held can not go there', () => {
  const warrior = thingOf({ type: 'warrior', seat: 0 });
  expect(whyNotThere(d, thingOf(sawmill), null, 'c4')?.reason).toBe('full');
  expect(whyNotThere(d, thingOf(sawmill), null, 'c1')).toBeNull();
  expect(whyNotThere(d, warrior, 'clearing:c1', 'c4')?.reason).toBe('rule');
  expect(whyNotThere(d, warrior, 'clearing:c1', 'c1')).toBeNull();
  expect(whyNotThere(d, 'card:anvil-fox-1', null, 'c4')).toBeNull();
});

test('the reasons are only sent to whoever decides', () => {
  const game = realGame();
  const { seat } = decisionOf(game);
  expect(viewFor(game.state, seat).decisions[0]?.refused?.length).toBeGreaterThan(0);
  expect(JSON.stringify(viewFor(game.state, seat + 1))).not.toContain('refused');
});

test('the clearing that a move sets out from needs no reason', () => {
  let draft: Draft = emptyDraft;
  for (const g of [pick('move'), at('c1')]) ({ draft } = perform(d, draft, g, () => null));
  expect(lastMistake(d, draft)).toEqual({ thing: clearingThing('c1'), why: null, isStart: true });
});

test('a clearing that was chosen already is not called wrong', () => {
  const battle = (target: number): Option => ({
    id: `b${target}`,
    action: 'battle',
    label: 'Battle',
    to: place('c5'),
    target,
  });
  const fight = { ...d, options: [battle(1), battle(2), move('c1', 'c2')] };
  let draft: Draft = emptyDraft;
  const click = (g: Gesture) => ({ draft } = perform(fight, draft, g, () => 'Dice decide it.'));
  click(pick('battle'));
  click(at('c5'));
  expect(lastMistake(fight, draft)).toMatchObject({ isChosen: true });
  // Nor while a yes is all that is missing.
  click({ type: 'pick', picks: { target: '1' } });
  click(at('c5'));
  expect(lastMistake(fight, draft)).toMatchObject({ isChosen: true });
  click(at('c1'));
  expect(lastMistake(fight, draft)).toMatchObject({ isChosen: false });
});
