import type { Option } from '@root/engine';
import { expect, test } from 'vitest';
import {
  choiceLabel,
  describeOption,
  lawOfUse,
  lookLabel,
  needsQuestion,
  question,
  sharedStart,
  startOf,
} from './choiceText.ts';
import type { Choice } from './choose.ts';
import type { Names } from './names.ts';

const names = {
  faction: () => 'eyrie',
  seat: (n: number) => ['Ann', 'Bob'][n],
  card: () => 'Ambush! (Fox)',
  clearing: () => 'Rabbit 2 (top)',
  pieces: () => 'a sawmill',
} as unknown as Names;

test('giving a card asks for a player, not for a hand', () => {
  const choices = [0, 1].map((seat): Choice => {
    const option = {
      id: `${seat}`,
      action: 'aid',
      label: 'Give Ambush! to',
      subject: { type: 'card', card: 'ambush-fox-1' },
      to: { at: 'hand', seat },
    } as Option;
    return { picks: { to: `hand:${seat}` }, options: [option] };
  });
  const known = { subject: 'card:ambush-fox-1' };
  expect(question('to', known, choices, 'Give Ambush! to', names)).toBe('Give Ambush! to whom?');
  expect(choices.map((c) => choiceLabel('to', c, names, 'vagabond'))).toEqual(['Ann', 'Bob']);
});

test('stealing a card asks for a player', () => {
  const label = 'Steal a random card from';
  const choices = [0, 1].map((seat): Choice => {
    const option = {
      id: `${seat}`,
      action: 'steal',
      label,
      from: { at: 'hand', seat },
      target: seat,
    } as Option;
    return { picks: { from: `hand:${seat}` }, options: [option] };
  });
  expect(question('from', {}, choices, label, names)).toBe('Steal a random card from whom?');
  expect(choices.map((c) => choiceLabel('from', c, names, 'vagabond'))).toEqual(['Ann', 'Bob']);
});

test('a column of the Decree that was clicked first is named', () => {
  const option = {
    id: '0',
    action: 'addToDecree',
    label: 'Add',
    subject: { type: 'card', card: 'ambush-fox-1' },
    to: { at: 'pile', seat: 0, pile: 'recruit' },
  } as Option;
  const choices: Choice[] = [{ picks: { subject: 'card:ambush-fox-1' }, options: [option] }];
  const label = 'Add a card to the Decree';
  expect(question('subject', { to: 'pile:recruit:0' }, choices, label, names)).toMatch(
    /\(Recruit.*\): which card\?$/,
  );
  expect(question('subject', {}, choices, label, names)).toBe('Add a card to the Decree: which card?');
});

test('a question ends where its label would go on', () => {
  const choices = ['a', 'b'].map((id): Choice => {
    const option = { id, action: 'aid', label: 'Give Ambush! to', subject: { type: 'card', card: id } };
    return { picks: { subject: `card:${id}` }, options: [option as Option] };
  });
  expect(question('subject', {}, choices, 'Give Ambush! to', names)).toBe('Give Ambush!: which card?');
  expect(question('id', {}, choices, 'Choose a leader', names)).toBe('Choose a leader');
});

test('a building asks for its clearing too, unless that was clicked first', () => {
  const choices = ['c1', 'c5'].map((clearing): Choice => {
    const option = {
      id: clearing,
      action: 'revolt',
      label: 'Revolt',
      subject: { type: 'piece', seat: 0, kind: 'building', name: `base-${clearing}` },
      to: { at: 'clearing', clearing },
    } as Option;
    return { picks: { subject: `piece:${clearing}` }, options: [option] };
  });
  expect(question('subject', {}, choices, 'Revolt', names)).toBe(
    'Revolt: which building, and in which clearing?',
  );
  const known = { to: 'clearing:c1' };
  const named = { ...names, clearing: () => 'Fox 1' } as unknown as Names;
  expect(question('subject', known, choices, 'Revolt', named)).toBe('Revolt in Fox 1: which building?');
});

test('two ways of the same thing are asked in the question, and the buttons are short', () => {
  const choices = ['score 2 points', 'draw 2 cards'].map((way): Choice => {
    const option = { id: way, action: 'quest', label: `Errand: ${way}` } as Option;
    return { picks: { id: way }, options: [option] };
  });
  const asked = question('id', {}, choices, 'Complete a quest', names);
  expect(asked).toBe('Errand: score 2 points, or draw 2 cards?');
  const start = sharedStart(choices);
  expect(choices.map((c) => choiceLabel('id', c, names, 'vagabond', start))).toEqual([
    'Score 2 points',
    'Draw 2 cards',
  ]);
});

test('a piece that is replaced where it stands is named with its owner, and goes nowhere', () => {
  const at = { at: 'clearing', clearing: 'c2' };
  const converts = [0, 1].map(
    (target) =>
      ({
        id: `${target}`,
        action: 'convert',
        label: 'Convert',
        subject: { type: 'warrior', seat: target },
        from: at,
        to: at,
        target,
      }) as Option,
  );
  const [first] = converts as [Option, Option];
  expect(describeOption(first, names)).toBe("Convert Ann's warrior in Rabbit 2 (top)");
  const subject = { type: 'piece', seat: 1, kind: 'building', name: 'sawmill' } as const;
  expect(describeOption({ ...first, label: 'Sanctify', subject, target: 1 }, names)).toBe(
    "Sanctify Bob's sawmill in Rabbit 2 (top)",
  );
  const choices = converts.map((o): Choice => ({ picks: { subject: `warrior:${o.target}` }, options: [o] }));
  expect(question('subject', {}, choices, 'Convert', names)).toBe('Convert whose warrior?');
  // The name of a card is no verb.
  const orders = converts.map(
    (o): Choice => ({
      picks: { subject: `warrior:${o.target}` },
      options: [{ ...o, action: 'use:false-orders-fox-1' }],
    }),
  );
  expect(question('subject', {}, orders, 'False Orders', names)).toBe('False Orders: whose warriors?');
});

test('two things of which only one is about a piece are told apart by what they do', () => {
  const [join, gather] = [
    { id: 'join', action: 'use', label: 'Bandit Gangs: place a warrior at each Bandit' },
    {
      id: 'gather',
      action: 'use',
      label: 'Bandit Gangs: place one more Bandit',
      subject: { type: 'warrior' },
    },
  ] as unknown as [Option, Option];
  const choices: Choice[] = [
    { picks: { subject: '' }, options: [join] },
    { picks: { subject: 'warrior' }, options: [gather] },
  ];
  expect(question('subject', {}, choices, 'Bandit Gangs', names)).toBe(
    'Bandit Gangs: place a warrior at each Bandit, or place one more Bandit?',
  );
  const start = startOf('subject', choices);
  expect(choices.map((c) => choiceLabel('subject', c, names, 'eyrie', start))).toEqual([
    'Place a warrior at each Bandit',
    'Place one more Bandit',
  ]);
});

test('what a hireling or a landmark does is in their part of the Law', () => {
  const uses = (...actions: string[]) => lawOfUse(actions.map((action) => ({ action }) as Option));
  expect(uses('use:gangs.0', 'use:gangs.0')).toBe('22.2');
  expect(uses('use:rabbittown')).toBe('24');
  expect(uses('move')).toBeNull();
  expect(uses('use:gangs.0', 'move')).toBeNull();
});

test('Black Market: which of its cards, and the Brigand: which item', () => {
  const choicesOf = (options: unknown[], facet: 'to' | 'subject') =>
    (options as Option[]).map((o, i): Choice => ({ picks: { [facet]: `${i}` }, options: [o] }));
  const card = { type: 'card', card: 'tax-collector-fox-1' };
  const swaps = [0, 1, 2].map((slot) => ({ action: 'swap', subject: card, to: { at: 'market', slot } }));
  expect(question('to', { subject: 'card' }, choicesOf(swaps, 'to'), 'Black Market', names)).toMatch(
    /^Black Market: swap .+ for which one\?$/,
  );
  const items = ['bag', 'boot'].map((item) => ({
    action: 'rob',
    label: `exhaust the ${item}`,
    subject: { type: 'item', id: item, item },
  }));
  expect(question('subject', {}, choicesOf(items, 'subject'), 'The Brigand', names)).toBe(
    'The Brigand: which item?',
  );
});

test('a closed path is named once, and its question says what is opened', () => {
  const option = {
    id: 'open',
    action: 'openPath',
    label: 'Open the path',
    subject: { type: 'path', path: 'c1-c2' },
    card: 'ambush-fox-1',
  } as Option;
  const places = { ...names, shortClearing: (id: string) => id } as Names;
  expect(describeOption(option, places)).toBe('Open the path between c1 and c2 with Ambush! (Fox)');
  const choices: Choice[] = [{ picks: { card: option.card as string }, options: [option] }];
  expect(question('card', { subject: 'path:c1-c2' }, choices, option.label, places)).toBe(
    'Open the path: which card?',
  );
});

test('no question and no button says anything twice', () => {
  const strikes = [0, 1].map((target): Choice => {
    const option = {
      action: 'strike',
      label: 'Remove 1 warrior of',
      subject: { type: 'warrior', seat: target },
      target,
    };
    return { picks: { subject: `warrior:${target}` }, options: [option as Option] };
  });
  expect(question('subject', {}, strikes, 'Remove 1 warrior of', names)).toBe('Remove 1 warrior: whose?');

  const at = { at: 'clearing', clearing: 'c2' } as const;
  const start = { action: 'start', label: 'Start here', to: at } as Option;
  expect(describeOption(start, names)).toBe('Start in Rabbit 2 (top)');
  expect(question('to', {}, [{ picks: {}, options: [start] }], 'Start here', names)).toBe(
    'Start in which clearing?',
  );
  const free = { ...start, label: 'Free 2 warriors', note: '2' };
  expect(lookLabel({ picks: { to: 'clearing:c2' }, options: [free] }, names, 'knaves')).toBe(
    'Free 2 warriors here',
  );
  expect(describeOption({ ...start, label: 'Free 2 warriors', note: '2' }, names)).toBe(
    'Free 2 warriors in Rabbit 2 (top)',
  );
  expect(describeOption({ ...start, label: 'Replace a mob', from: at }, names)).toBe(
    'Replace a mob in Rabbit 2 (top)',
  );
});

test('a card to spend is named, whatever it is spent as', () => {
  const recruit = (suit: string) =>
    ({ label: `Recruit in ${suit} clearings`, card: 'ambush-bird-1', note: `${suit} clearings` }) as Option;
  const label = (...options: [Option, ...Option[]]) =>
    choiceLabel('card', { picks: {}, options }, names, 'corvid');
  expect(label(recruit('fox'), recruit('mouse'))).toBe('Ambush! (Fox)');
  expect(label(recruit('fox'))).toBe('Ambush! (Fox): fox clearings');
  // Of the Decree, where the name comes first already.
  expect(label({ ...recruit('fox'), note: 'Ambush!, bird' })).toBe('Ambush!, bird');
});

test('a warrior that a card places is no question about whose it is', () => {
  const option = {
    action: 'recruit',
    label: 'Recruit two warriors',
    subject: { type: 'warrior', seat: 0 },
  } as Option;
  const choices: Choice[] = [{ picks: {}, options: [{ ...option, card: 'ambush-bird-1' }] }];
  expect(question('card', {}, choices, 'Recruit two warriors', names)).toBe(
    'Recruit two warriors: which card?',
  );
});

const piece = (x: Partial<Option>) => ({ id: 'x', action: 'use', label: '', ...x }) as Option;
const at = (clearing: string) => ({ at: 'clearing', clearing }) as const;

test('a label that waits for a name gets it before the place', () => {
  const label = 'False Orders: Move 1 of the warriors of';
  const choices = ['c1', 'c2'].map((to): Choice => {
    const o = piece({ label, target: 1, from: at('c3'), to: at(to) });
    return { picks: { to: `clearing:${to}` }, options: [o] };
  });
  expect(question('to', { from: 'clearing:c3' }, choices, label, names)).toBe(
    'False Orders: Move 1 of the warriors of Bob from Rabbit 2 (top) to which clearing?',
  );
});

test('the card to pay with is not asked for like the one to take', () => {
  const choices = ['Sappers', 'Ambush!'].map((card): Choice => {
    const o = piece({ action: 'takeDominance', label: `Take Dominance (Mouse) for ${card}`, card });
    return { picks: { card }, options: [o] };
  });
  expect(question('card', {}, choices, 'Take a dominance card', names)).toBe(
    'Take Dominance (Mouse) for which card?',
  );
});

test('two deeds, of which one moves a piece, keep their labels', () => {
  const charge = piece({
    action: 'assault',
    label: 'Move, then assault',
    subject: { type: 'warrior', seat: 0 },
  });
  const choices: Choice[] = [
    { picks: {}, options: [piece({ action: 'assault', label: 'Assault', target: 1 })] },
    { picks: {}, options: [charge] },
  ];
  expect(question('subject', {}, choices, 'Assault', names)).toBe('Assault: which way?');
  const start = startOf('subject', choices);
  expect(choices.map((c) => choiceLabel('subject', c, names, 'knaves', start))).toEqual([
    'Assault',
    'Move, then assault',
  ]);
});

test('a question is needed where only the card that asks is left, and is not named', () => {
  const option = piece({ action: 'use:cobbler-rabbit-1' });
  const effect = { kind: 'turn.effect', prompt: 'Use an effect at the start of Evening?' };
  expect(needsQuestion(effect, option, 'eyrie')).toBe(true);
  expect(needsQuestion({ ...effect, prompt: 'Cobbler: move?' }, option, 'eyrie')).toBe(false);
  expect(needsQuestion({ kind: 'eyrie.leader', prompt: 'Choose a leader' }, piece({}), 'eyrie')).toBe(false);
});
