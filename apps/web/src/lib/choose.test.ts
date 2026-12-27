import { type Decision, type Option, validParam } from '@root/engine';
import { describe, expect, test } from 'vitest';
import { act, decisionOf, newGame } from '../test/fixtures.ts';
import {
  clearingThing,
  type Draft,
  emptyDraft,
  type Gesture,
  isBesideThePoint,
  isNextStep,
  marksFor,
  perform as performWith,
  stageOf,
  toIntent,
} from './choose.ts';
import { warningFor } from './warning.ts';

const perform = (d: Decision, draft: Draft, g: Gesture) => performWith(d, draft, g, warningFor(undefined));

function play(d: Decision, ...gestures: Gesture[]) {
  let draft: Draft = emptyDraft;
  let chosen: ReturnType<typeof perform>['chosen'];
  for (const g of gestures) ({ draft, chosen } = perform(d, draft, g));
  return { draft, chosen, stage: stageOf(d, draft) };
}
const pick = (picks: Record<string, string>): Gesture => ({ type: 'pick', picks });
const at = (clearing: string): Gesture => ({ type: 'thing', thing: clearingThing(clearing) });
const card = (id: string): Gesture => ({ type: 'thing', thing: `card:${id}` });
const things = (...ids: string[]) => new Set(ids.map(clearingThing));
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
    expect(marksFor(turn, start.draft).legal).toEqual(things('c1', 'c2', 'c4'));

    const from = play(turn, pick({ action: 'move' }), at('c1'));
    expect(from.stage).toMatchObject({ at: 'choose', facet: 'to' });
    const marks = marksFor(turn, from.draft);
    expect(marks.chosen).toContain('clearing:c1');
    expect(marks.legal).toEqual(things('c2', 'c4', 'c5'));

    const to = play(turn, pick({ action: 'move' }), at('c1'), at('c5'));
    expect(to.stage).toMatchObject({ at: 'amount', param: { min: 1, max: 3 } });
    expect(marksFor(turn, to.draft).arrow).toEqual({ from: 'clearing:c1', to: 'clearing:c5' });

    const done = play(turn, pick({ action: 'move' }), at('c1'), at('c5'), { type: 'amount', value: 2 });
    expect(done.chosen).toEqual({ optionId: 'move:c1:c5', param: 2 });
    expect(done.draft).toEqual(emptyDraft);
  });

  test.each([
    [0, 1],
    [99, 3],
    [2.4, 2],
  ])('an amount of %d is kept within the limits', (value, expected) => {
    const r = play(turn, pick({ from: 'clearing:c1', to: 'clearing:c5' }), { type: 'amount', value });
    expect(r.chosen?.param).toBe(expected);
    const option = turn.options.find((o) => o.id === 'move:c1:c5');
    expect(validParam(option?.param, r.chosen?.param)).toBe(true);
  });

  test('two clicks on the map are enough, and a single warrior goes at once', () => {
    const look = play(turn, at('c1'));
    expect(marksFor(turn, look.draft)).toMatchObject({
      chosen: things('c1'),
      legal: things('c2', 'c4', 'c5'),
    });
    expect(play(turn, at('c1'), at('c5')).stage).toMatchObject({
      at: 'amount',
      option: { id: 'move:c1:c5' },
    });
    expect(play(turn, at('c4'), at('c1')).chosen).toEqual({ optionId: 'move:c4:c1', param: 1 });
  });

  test('a clearing that is not a legal place is only remembered as a mistake', () => {
    const before = play(turn, pick({ action: 'move' }), at('c1'));
    expect(perform(turn, before.draft, at('c12'))).toEqual({
      draft: { ...before.draft, wrong: 'clearing:c12' },
    });
  });

  test('one gesture can fix everything, as dropping a piece will', () => {
    const drop = pick({ subject: 'warrior:0', from: 'clearing:c1', to: 'clearing:c5' });
    expect(play(turn, drop).stage).toMatchObject({ at: 'amount', option: { id: 'move:c1:c5' } });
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
    expect(stage).toMatchObject({ at: 'look', thing: 'clearing:c1' });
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
    const { stage } = play(turn, at('c1'), pick({ action: 'move', from: 'clearing:c1' }), at('c5'));
    expect(stage).toMatchObject({ at: 'amount', option: { id: 'move:c1:c5' } });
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

/** A question made for the test, about options that the practice factions don't have. */
const ask = (options: Partial<Option>[], unavailable: Decision['unavailable'] = []): Decision => ({
  id: '9.0',
  seat: 0,
  kind: 'test',
  lawRef: '1',
  prompt: '',
  options: options.map((o, i) => ({ id: `o${i}`, action: 'do', label: 'Do it', ...o })),
  unavailable,
});
const place = (clearing: string) => ({ at: 'clearing', clearing }) as const;
const held = (id: string) => ({ type: 'card', card: id }) as const;

describe('questions about one thing', () => {
  const march = ask([
    { action: 'move', to: place('c1') },
    { action: 'move', to: place('c2') },
    { id: 'stop', action: 'stop', label: 'Stop' },
  ]);
  test('are asked at once, with the way out next to them', () => {
    expect(stageOf(march, emptyDraft)).toMatchObject({ at: 'choose', facet: 'to', others: [{ id: 'stop' }] });
    expect(marksFor(march, emptyDraft).legal).toEqual(things('c1', 'c2'));
    expect(play(march, at('c2')).chosen).toEqual({ optionId: 'o1' });
    expect(play(march, pick({ id: 'stop' })).chosen).toEqual({ optionId: 'stop' });
  });
  test('with a violet edge for the only place there is', () => {
    const giveUp = { action: 'turmoil', causesTurmoil: true } as const;
    const one = ask([{ action: 'build', to: place('c1') }, giveUp]);
    expect(marksFor(one, emptyDraft).legal).toEqual(things('c1'));
    expect(play(one, at('c1')).chosen).toEqual({ optionId: 'o0' });
    const eitherCard = ask([
      { action: 'build', to: place('c1'), card: 'anvil-fox-1' },
      { action: 'build', to: place('c1'), card: 'root-tea-mouse-1' },
    ]);
    expect(marksFor(eitherCard, emptyDraft).legal).toContain('clearing:c1');
    expect(marksFor(eitherCard, emptyDraft).chosen).toEqual(new Set());
  });
  test('with what sets a place apart from the others', () => {
    const steps = ask([
      { action: 'move', to: place('c1'), note: '1 extra boot' },
      { action: 'move', to: place('c2') },
    ]);
    expect(marksFor(steps, emptyDraft).notes).toEqual(new Map([['clearing:c1', '1 extra boot']]));
  });
  test('but not if that would hide an action that is unavailable', () => {
    const no = [{ action: 'battle', reason: 'No', lawRef: '4.3' }];
    const crafting = ask(
      ['anvil-fox-1', 'root-tea-mouse-1'].map((c) => ({ action: 'craft', subject: held(c) })),
      no,
    );
    expect(stageOf(crafting, emptyDraft)).toEqual({ at: 'start' });
    // The map shows where at once, and the reasons are below.
    expect(stageOf(ask(march.options, no), emptyDraft)).toMatchObject({ at: 'choose', facet: 'to' });
  });
});

describe('cards', () => {
  const pile = (name: string) => ({ at: 'pile', seat: 0, pile: name }) as const;
  const decree = ask([
    { action: 'add', subject: held('anvil-fox-1'), to: pile('move') },
    { action: 'add', subject: held('anvil-fox-1'), to: pile('battle') },
    { action: 'add', subject: held('root-tea-mouse-1'), to: pile('move') },
    { action: 'add', subject: held('root-tea-mouse-1'), to: pile('battle') },
  ]);
  test('can be clicked, and then ask for the rest', () => {
    const { stage } = play(decree, card('anvil-fox-1'));
    expect(stage).toMatchObject({ at: 'choose', facet: 'to' });
    expect(play(decree, card('anvil-fox-1'), pick({ to: 'pile:battle:0' })).chosen).toEqual({
      optionId: 'o1',
    });
  });
  test('and a clearing can be clicked in either order', () => {
    const d = ask([
      { action: 'overwork', subject: held('anvil-fox-1'), to: place('c1') },
      { action: 'overwork', subject: held('anvil-fox-1'), to: place('c6') },
      { action: 'end' },
      { action: 'craft', subject: held('anvil-fox-1') },
    ]);
    for (const clicks of [
      [card('anvil-fox-1'), at('c6')],
      [at('c6'), card('anvil-fox-1')],
    ]) {
      const { stage } = play(d, ...clicks);
      // Nobody has said that they want to overwork, so it isn't done behind their back.
      expect(stage).toMatchObject({ at: 'confirm', option: { id: 'o1' } });
      expect(play(d, ...clicks, confirm).chosen).toEqual({ optionId: 'o1' });
    }
  });
});

describe('spreading an amount', () => {
  const allocate = ask([{ param: { type: 'allocate', total: 3, max: { c1: 2, c4: 2 } } }]);
  test('by clicking the map, never beyond what there is', () => {
    const some = play(allocate, at('c1'), at('c1'));
    expect(some.stage).toMatchObject({ at: 'spread', left: 1 });
    expect(marksFor(allocate, some.draft).amounts.get('clearing:c1')).toEqual({ value: 2, max: 2 });
    expect(play(allocate, at('c1'), confirm).chosen).toBeUndefined();
    const { chosen } = play(allocate, at('c1'), at('c1'), at('c4'), confirm);
    expect(chosen).toEqual({ optionId: 'o0', param: { c1: 2, c4: 1 } });
    expect(validParam(allocate.options[0]?.param, chosen?.param)).toBe(true);
  });
  test('by buttons, both ways', () => {
    const add = (key: string, by: 1 | -1): Gesture => ({ type: 'add', key, by });
    const gestures = [add('c4', 1), add('c4', 1), add('c4', 1), add('c4', -1), add('c1', 1), add('c1', 1)];
    expect(play(allocate, ...gestures, confirm).chosen?.param).toEqual({ c1: 2, c4: 1 });
  });
  test('a set of cards is a list', () => {
    const d = ask([{ param: { type: 'subset', size: 1, of: ['anvil-fox-1', 'root-tea-mouse-1'] } }]);
    const { chosen } = play(d, card('anvil-fox-1'), card('anvil-fox-1'), card('root-tea-mouse-1'), confirm);
    expect(chosen).toEqual({ optionId: 'o0', param: ['root-tea-mouse-1'] });
  });
  test('only what a click would change is marked', () => {
    const of = ['anvil-fox-1', 'root-tea-mouse-1', 'bake-sale-rabbit-1'];
    const marked = (size: number, ...cards: Gesture[]) => {
      const d = ask([{ param: { type: 'subset', size, of } }]);
      return [...marksFor(d, play(d, ...cards).draft).legal];
    };
    const all = of.map((id) => `card:${id}`);
    const [first, second] = [card('anvil-fox-1'), card('root-tea-mouse-1')];
    expect(marked(2, first)).toEqual(all);
    expect(marked(2, first, second)).toEqual(all.slice(0, 2));
    // A single one can be exchanged by clicking another.
    expect(marked(1, first)).toEqual(all);
    const d = ask([{ param: { type: 'subset', size: 1, of } }]);
    const byButton: Gesture = { type: 'add', key: 'root-tea-mouse-1', by: 1 };
    expect(play(d, first, byButton, confirm).chosen?.param).toEqual(['root-tea-mouse-1']);
  });
  test('without a choice there is nothing to ask', () => {
    const d = ask([{ param: { type: 'allocate', total: 4, max: { c1: 2, c4: 2 } } }, { action: 'end' }]);
    expect(play(d, pick({ action: 'do' })).chosen?.param).toEqual({ c1: 2, c4: 2 });
  });
});

test('a choice that causes turmoil has to be confirmed', () => {
  const d = ask([{ action: 'recruit', causesTurmoil: true }, { action: 'move' }]);
  expect(play(d, pick({ action: 'recruit' }))).toMatchObject({ chosen: undefined, stage: { at: 'confirm' } });
  expect(play(d, pick({ action: 'recruit' }), confirm).chosen).toEqual({ optionId: 'o0' });
});

test('an intent names the decision it was made for', () => {
  expect(toIntent(turn, { optionId: 'draw' })).toEqual({
    decisionId: turn.id,
    optionId: 'draw',
  });
});

test('the board goes on with the turn, but gives no answers', () => {
  const d = decisionOf(newGame());
  expect(isNextStep(d, 'end')).toBe(true);
  // Such as showing the Alliance your hand, which has nothing to do with Daylight.
  expect(isNextStep(d, 'decline')).toBe(false);
  expect(isNextStep(d, 'takeNothing')).toBe(false);
  expect(isNextStep({ ...d, kind: 'battle.effect' }, 'done')).toBe(false);
});

test('a button that names only the action does not spend a card unseen', () => {
  const d = ask([
    { action: 'overwork', subject: held('anvil-fox-1'), from: { at: 'hand', seat: 0 }, to: place('c1') },
    { action: 'recruit' },
  ]);
  const brief = (action: string): Gesture => ({ type: 'pick', picks: { action }, isBrief: true });
  expect(play(d, brief('overwork'))).toMatchObject({ chosen: undefined, stage: { at: 'confirm' } });
  expect(play(d, brief('overwork'), confirm).chosen).toEqual({ optionId: 'o0' });
  expect(play(d, brief('recruit')).chosen).toEqual({ optionId: 'o1' });
  // In the list of choices the button says all of it.
  expect(play(d, pick({ action: 'overwork' })).chosen).toEqual({ optionId: 'o0' });
});

describe('when there is only one thing to do', () => {
  const give = {
    action: 'give',
    label: 'Give',
    subject: held('anvil-fox-1'),
    from: { at: 'hand', seat: 0 },
  } as const;
  const showing = { action: 'decline', label: 'Show your hand' };

  test('a click on it asks for a confirmation, and nothing else', () => {
    const d = ask([give, showing]);
    expect(marksFor(d, emptyDraft).legal).toEqual(new Set(['card:anvil-fox-1']));
    const clicked = play(d, card('anvil-fox-1'));
    expect(clicked.stage).toMatchObject({ at: 'confirm', option: { action: 'give' } });
    expect(clicked.chosen).toBeUndefined();
    expect(play(d, card('anvil-fox-1'), confirm).chosen).toBeDefined();
  });
  test('a second click on it takes it back', () => {
    const d = ask([give, showing]);
    const again = play(d, card('anvil-fox-1'), card('anvil-fox-1'));
    expect(again.chosen).toBeUndefined();
    expect(again.stage).not.toMatchObject({ at: 'confirm' });
    const build = ask([
      { action: 'build', to: place('c7'), causesTurmoil: true },
      { action: 'build', to: place('c8') },
    ]);
    const built = (...clicks: Gesture[]) => {
      let draft: Draft = emptyDraft;
      for (const g of clicks) ({ draft } = perform(build, draft, g));
      return stageOf(build, draft).at;
    };
    expect(built(at('c7'))).toBe('confirm');
    expect(built(at('c7'), at('c7'))).toBe('choose');
  });
  test('its place is lit', () => {
    const d = ask([{ action: 'recruit', to: place('c4') }]);
    expect(marksFor(d, emptyDraft).legal).toEqual(things('c4'));
    expect(play(d, at('c4')).chosen).toBeDefined();
  });
});

test('a click beside the point leaves the question as it was', () => {
  const d = ask([
    { action: 'build', to: place('c1') },
    { action: 'build', to: place('c2') },
  ]);
  const wrong = play(d, at('c5'));
  expect(isBesideThePoint(d, wrong.draft)).toBe(true);
  expect(marksFor(d, wrong.draft).legal).toEqual(things('c1', 'c2'));
  expect(play(d, at('c5'), at('c5')).draft.look).toBeNull();
  expect(play(d, at('c5'), at('c1')).chosen).toBeDefined();
});

test('how many were put down is not asked again after the card for it', () => {
  const move = {
    action: 'move',
    from: place('c1'),
    to: place('c2'),
    param: { type: 'count', min: 1, max: 7 },
  } as const;
  const d = ask([move, { ...move, card: 'anvil-fox-1' }]);
  const ids = d.options.map((o) => o.id);
  const dropped = play(d, { type: 'drop', ids, amount: 4 });
  expect(dropped.stage).toMatchObject({ at: 'choose', facet: 'card' });
  expect(play(d, { type: 'drop', ids, amount: 4 }, pick({ card: 'card:anvil-fox-1' })).chosen).toEqual({
    optionId: ids[1],
    param: 4,
  });
});

test('what a choice sets off is said before it is made', () => {
  const consequences = ['You will owe the Alliance a fox or bird card for Outrage.'];
  const d = ask([{ action: 'recruit', to: place('c4'), consequences }]);
  const { stage, chosen } = play(d, at('c4'));
  expect(chosen).toBeUndefined();
  expect(stage).toMatchObject({ at: 'confirm' });
  expect(warningFor(undefined)(d.options[0] as Option)).toBe(consequences[0]);
});

test('the last card in hand is not spent on a path before it was named', () => {
  const path = (name: string, held: string): Option => ({
    id: `${name}:${held}`,
    action: 'openPath',
    label: 'Open the path',
    subject: { type: 'path', path: name },
    card: held,
    points: 1,
  });
  const asked = (...held: string[]): Decision => ({
    ...turn,
    options: [
      ...held.flatMap((x) => [path('c1-c2', x), path('c3-c4', x)]),
      { id: 'end', action: 'end', label: 'End turn' },
    ],
  });
  const onPath = pick({ subject: 'path:c1-c2' });
  const last = play(asked('sappers-bird-1'), pick({ action: 'openPath' }), onPath);
  expect(last.chosen).toBeUndefined();
  expect(last.stage).toMatchObject({ at: 'confirm', option: { card: 'sappers-bird-1' } });
  // Picked by hand, it has been seen.
  const two = play(
    asked('sappers-bird-1', 'anvil-fox-1'),
    pick({ action: 'openPath' }),
    onPath,
    card('anvil-fox-1'),
  );
  expect(two.chosen).toEqual({ optionId: 'c1-c2:anvil-fox-1' });
});
