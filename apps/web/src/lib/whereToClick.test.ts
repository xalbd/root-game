import {
  type Decision,
  type Option,
  type Session,
  STANDARD,
  setUp,
  startSession,
  viewFor,
} from '@root/engine';
import type { RoomState } from '@root/protocol';
import { describe, expect, test } from 'vitest';
import { act, allianceGame, decisionOf, namesFor, realGame, vagabondGame } from '../test/fixtures.ts';
import { title } from '../ui/Actions.tsx';
import { possibleNow } from './choiceText.ts';
import { type Draft, emptyDraft, marksFor, perform, stageOf, thingOf } from './choose.ts';
import { makeNames } from './names.ts';
import { isOwnDoing, offTable } from './onTable.ts';
import { askedAs, withNamedLabels } from './prompt.ts';
import { factionsOf } from './seats.ts';
import { whereToClick, whereToClickNext, whereToClickThem } from './whereToClick.ts';

const asked = (game: Session) => {
  const d = decisionOf(game);
  return whereToClick(d, viewFor(game.state, d.seat), namesFor(game));
};

const click = (d: Decision, draft: Draft, thing: string) =>
  perform(d, draft, { type: 'thing', thing }, () => null);
const clicked = (d: Decision, thing: string) => stageOf(d, click(d, emptyDraft, thing).draft);

test('names the part of the table that answers a question', () => {
  const daylight = realGame();
  expect(asked(daylight)).toBe('Click anything with a violet edge.');
  expect(asked(vagabondGame())).toBe('To slip, click a clearing or forest with a violet edge.');
  const move = decisionOf(daylight).options.find((o) => o.action === 'move');
  expect(asked(act(daylight, move?.id ?? '', 1))).toBe('To march, click warriors with a violet edge.');
});

test('says where a move starts if it can only start there', () => {
  const daylight = realGame();
  const moves = decisionOf(daylight).options.filter((o) => o.action === 'move');
  const first = moves[0]?.from;
  const from = first?.at === 'clearing' ? first.clearing : '';
  const options = moves.filter((o) => o.from?.at === 'clearing' && o.from.clearing === from);
  const d = { ...decisionOf(daylight), kind: 'eyrie.decree', options };
  const names = namesFor(daylight);
  expect(whereToClick(d, viewFor(daylight.state, 0), names)).toBe(
    `To move from ${names.shortClearing(from)}, click a clearing with a violet edge.`,
  );
});

test('a pawn in a clearing can go to a forest', () => {
  const game = vagabondGame();
  const slip = (to: Option['to']): Option => ({
    id: JSON.stringify(to),
    action: 'slip',
    label: 'Slip',
    subject: { type: 'pawn', seat: 0 },
    from: { at: 'clearing', clearing: 'c1' },
    to,
  });
  const options = [slip({ at: 'clearing', clearing: 'c5' }), slip({ at: 'forest', forest: 'A' })];
  const d = { ...decisionOf(game), kind: 'vagabond.slip', options };
  expect(whereToClick(d, viewFor(game.state, 0), namesFor(game))).toBe(
    'To slip, click a clearing or forest with a violet edge.',
  );
});

test('says nothing when only buttons will do', () => {
  const game = realGame();
  const d = { ...decisionOf(game), kind: 'battle.effect', options: [] };
  expect(whereToClick(d, viewFor(game.state, 0), namesFor(game))).toBeNull();
});

test('names whose item can be taken', () => {
  const game = vagabondGame();
  const boot = { id: 'boot9', item: 'boot' } as const;
  const view = viewFor(game.state, 0);
  const seats = view.seats.map((s) => (s.seat === 1 ? { ...s, items: [boot] } : s));
  const take: Option = {
    id: 'take:boot9',
    action: 'takeItem',
    label: '',
    subject: { type: 'item', ...boot },
    from: { at: 'items', seat: 1 },
  };
  const d = { ...decisionOf(game), kind: 'vagabond.aid', options: [take] };
  const names = namesFor(game);
  expect(whereToClick(d, { ...view, seats } as typeof view, names)).toBe(
    `Click an item with a violet edge beside ${names.seat(1)}'s name.`,
  );
});

test('several things at once', () => {
  const game = realGame();
  const view = viewFor(game.state, 0);
  const [card] = view.hand;
  const where = (thing: string, total: number, kind = 'turn.action') =>
    whereToClickThem({ ...decisionOf(game), kind }, [{ thing }], view, namesFor(game), `${total}`);
  expect(where(`card:${card}`, 2)).toBe('Click 2 cards in your hand.');
  expect(where('item:x:boot', 1)).toBe('Click 1 item on your board.');
  expect(where('warrior:1', 1)).toBe('Click 1 warrior on your board.');
  expect(where('warrior:1', 1, 'battle.hits')).toBe('Click 1 warrior on the map.');
  expect(where('clearing:c1', 3)).toBe('Click 3 clearings on the map.');
});

test('with one kind of action left, its button on the board is pointed out', () => {
  const game = realGame();
  const d = decisionOf(game);
  const view = viewFor(game.state, 0);
  const battles = ['c1', 'c2'].map((clearing) => ({
    id: clearing,
    action: 'battle',
    label: `Battle ${clearing}`,
    target: 1,
    to: { at: 'clearing' as const, clearing },
  }));
  const where = (options: typeof d.options) =>
    whereToClick({ ...d, kind: 'turn.action', options, unavailable: [] }, view, namesFor(game));
  // Its button on the board, or the warriors who fight.
  expect(where(battles.slice(0, 1))).toBe('To battle, click anything with a violet edge.');
  const path = { type: 'path' as const, path: 'c1-c2' };
  expect(where([{ id: 'open', action: 'openPath', label: 'Open a path', subject: path }])).toBe(
    'To open a path, click a closed path with a violet edge.',
  );
  expect(where([...battles, { ...battles[0], id: 'x', action: 'move' } as (typeof battles)[0]])).toBe(
    'Click anything with a violet edge.',
  );
});

test('warriors who can battle have the edge too, so not only the board is pointed out', () => {
  const game = realGame();
  const d = decisionOf(game);
  const seen = viewFor(game.state, d.seat);
  const seats = seen.seats.map((s) => (s.seat === d.seat ? { ...s, faction: 'council' } : s));
  const at = { at: 'clearing', clearing: 'c1' };
  const battle = { id: 'b', action: 'battle', label: 'Battle', target: 1, to: at };
  const [score, draw] = ['score', 'draw'].map((action) => ({ id: action, action, label: action }));
  const where = (...options: unknown[]) => {
    const asks = { ...d, kind: 'council.act', options: options as Option[], unavailable: [] };
    return whereToClick(asks, { ...seen, seats, decisions: [asks] }, namesFor(game));
  };
  expect(where(battle, draw)).toBe('Click anything with a violet edge.');
  expect(where(score, draw)).toBe('Click what has a violet edge on your board.');
});

test('the edge is on the warriors who can go, also when a card could be taken instead', () => {
  const game = realGame();
  const d = decisionOf(game);
  const view = viewFor(game.state, d.seat);
  const [card = ''] = view.hand;
  const moves = d.options.filter((o) => o.action === 'move');
  const take = { id: 't', action: 'activateDominance', label: 'Activate', subject: { type: 'card', card } };
  const asks = { ...d, kind: 'eyrie.decree', options: [...moves, take as Option], unavailable: [] };
  expect(whereToClick(asks, { ...view, decisions: [asks] }, namesFor(game))).toMatch(
    /^To march, click warriors with a violet edge\. To .*, click a card with a violet edge in your hand\.$/,
  );
});

test('a warlord on the map is not looked for on the board', () => {
  const game = realGame();
  const d = decisionOf(game);
  const view = viewFor(game.state, d.seat);
  const at = (clearing: string) => ({ at: 'clearing' as const, clearing });
  const subject = { type: 'piece', seat: d.seat, kind: 'warrior', name: 'warlord' };
  const move = { id: 'm', action: 'advance', label: 'Move', subject, from: at('c1'), to: at('c2') };
  const battle = { id: 'b', action: 'battle', label: 'Battle', target: 1, to: at('c1') };
  const asks = { ...d, kind: 'x.advance', options: [move, battle] as Option[], unavailable: [] };
  expect(whereToClick(asks, { ...view, decisions: [asks] }, namesFor(game))).toBe(
    'Click anything with a violet edge.',
  );
});

test('banished warriors are somebody else’s, who are sent away (Law 17.6.1.1)', () => {
  const game = realGame();
  const options = ['c5', 'c9'].map((clearing) => ({
    id: clearing,
    action: 'sendAway',
    label: 'Send them there',
    subject: { type: 'warrior' as const, seat: 1 },
    from: { at: 'clearing' as const, clearing: 'c1' },
    to: { at: 'clearing' as const, clearing },
  }));
  const names = namesFor(game);
  const d = { ...decisionOf(game), kind: 'battle.banish', options, unavailable: [] };
  expect(whereToClick(d, viewFor(game.state, 0), names)).toBe(
    `To send ${names.seat(1)}'s warriors away from ${names.shortClearing('c1')}, click a clearing with a violet edge.`,
  );
});

test('a question about players is answered on their faction boards', () => {
  const game = realGame();
  const view = viewFor(game.state, 0);
  const asked = (label: string) => {
    const options = [1, 2].map((target) => ({ id: `${target}`, action: 'use', label, target }));
    return { ...decisionOf(game), kind: 'effect', options, unavailable: [] };
  };
  const whom = (label: string) => whereToClick(asked(label), view, namesFor(game));
  expect(whom('Extra card for')).toBe('Extra card for whom? Click a faction board with a violet edge.');
  expect(whom('Swap a card with')).toMatch(/^Swap a card with whom\? Click/);
  expect(whom('Force to attack:')).toMatch(/^Force whom to attack\? Click/);
  expect(whom('Battle')).toMatch(/^Battle whom\? Click/);
  expect(offTable(asked('Battle'), view)).toEqual([]);
});

test('what can be done now has a name, in the order of the board and without ending the turn', () => {
  const { options } = decisionOf(realGame());
  const names = possibleNow({ options, seat: 0 }, 'marquise');
  expect(names).toEqual(expect.arrayContaining(['March', 'Recruit']));
  expect(names.indexOf('March')).toBeLessThan(names.indexOf('Recruit'));
  expect(names.join()).not.toMatch(/End|Go to/);
});

test('supporters are not looked for beside the hand', () => {
  const supporter = 'anvil-fox-1';
  const game = allianceGame([supporter, 'root-tea-mouse-1', 'root-tea-rabbit-1']);
  const view = viewFor(game.state, 0);
  expect(
    whereToClickThem(decisionOf(game), [{ thing: `card:${supporter}` }], view, namesFor(game), '2'),
  ).toBe('Click 2 cards among your supporters.');
});

test('a dominance card beside the map is taken by clicking the card that pays for it', () => {
  const game = realGame((s) => {
    s.hands[0] = ['cobbler-rabbit-1'];
  });
  const view = viewFor(game.state, 0);
  const take: Option = {
    id: 'take',
    action: 'takeDominance',
    label: '',
    subject: { type: 'card', card: 'dominance-rabbit' },
    from: { at: 'available' },
    card: 'cobbler-rabbit-1',
  };
  const d = { ...decisionOf(game), kind: 'eyrie.craft', options: [take] };
  expect(whereToClick(d, view, namesFor(game))).toBe(
    'To take a dominance card, click a card with a violet edge in your hand.',
  );
  // On their turn, they most likely want to go on.
  const end: Option = { id: 'end', action: 'end', label: 'Go to Evening' };
  expect(whereToClick({ ...d, kind: 'turn.action', options: [take, end] }, view, namesFor(game))).toBe(
    'Click “Go to Evening” on your board. To take a dominance card, click a card with a violet edge in your hand.',
  );
});

test('with one thing left to do on your turn, says what', () => {
  const daylight = realGame();
  const options = decisionOf(daylight).options.filter((o) => o.action === 'move' || o.action === 'end');
  expect(
    whereToClick({ ...decisionOf(daylight), options }, viewFor(daylight.state, 0), namesFor(daylight)),
  ).toBe('To march, click warriors with a violet edge.');
});

test('sympathy goes on the map, though supporters pay for it', () => {
  const game = allianceGame(['anvil-fox-1', 'root-tea-mouse-1', 'root-tea-rabbit-1']);
  expect(asked(game)).toBe('To spread sympathy, click a clearing with a violet edge.');
});

test('with only cards to use on your turn, says that it is one of those', () => {
  const game = realGame();
  const view = viewFor(game.state, 0);
  const options = view.hand.map(
    (card): Option => ({ id: card, action: 'craft', label: '', subject: { type: 'card', card } }),
  );
  const d = { ...decisionOf(game), kind: 'turn.action', options };
  expect(whereToClick(d, view, namesFor(game))).toBe(
    'To craft a card, click a card with a violet edge in your hand.',
  );
});

test('giving up is only pointed out when nothing else will do', () => {
  const game = realGame();
  const build: Option = {
    id: 'b',
    action: 'build',
    label: 'Build a roost',
    to: { at: 'clearing', clearing: 'c1' },
  };
  const giveUp = (id: string): Option => ({
    id,
    action: 'turmoil',
    label: 'Fall into turmoil',
    causesTurmoil: true,
  });
  const view = viewFor(game.state, 0);
  const seats = view.seats.map((s) => (s.seat === 0 ? { ...s, faction: 'eyrie' } : s));
  const ask = (options: Option[]) =>
    whereToClick({ ...decisionOf(game), kind: 'eyrie.decree', options }, { ...view, seats }, namesFor(game));
  expect(ask([build, giveUp('t')])).toBe('To build a roost, click a clearing with a violet edge.');
  expect(ask([giveUp('t'), giveUp('u')])).toBe('Click “Fall into turmoil” on your board.');
});

test('an extra action begins with a verb too, so that it can follow "To"', () => {
  expect(
    possibleNow({ options: [{ id: 'x', action: 'extraAction', label: 'Spend' }], seat: 0 }, 'marquise'),
  ).toEqual(['Spend a bird card for an extra action']);
});

test('names the only crafted card that can be used', () => {
  const card = 'tax-collector-fox-1';
  const game = realGame((s) => {
    const own = s.seats[0];
    if (own) own.play = [card];
  });
  const use = (at: string): Option => ({
    id: at,
    action: `use:${card}`,
    label: 'Use Tax Collector',
    from: { at: 'clearing', clearing: at },
  });
  const view = viewFor(game.state, 0);
  const d = { ...decisionOf(game), options: [use('c1')] };
  expect(whereToClick(d, view, namesFor(game))).toBe(
    'To use Tax Collector, click it under Crafted on your board.',
  );
  // With a choice of clearings these are asked for at once.
  const either = { ...d, options: [use('c1'), use('c2')], unavailable: [] };
  expect(whereToClick(either, view, namesFor(game))).toBe(
    'To use Tax Collector, click a clearing with a violet edge.',
  );
});

test('tells an enclave to negotiate about from a roost to build, before either is chosen', () => {
  const game = realGame(undefined, ['eyrie', 'diaspora', 'marquise']);
  const to = { at: 'clearing', clearing: 'c11' } as const;
  const piece = (seat: number, kind: 'building' | 'token', name: string) =>
    ({ type: 'piece', seat, kind, name }) as const;
  const options: Option[] = [
    { id: 'a', action: 'build', label: 'Build a roost', subject: piece(0, 'building', 'roost'), to },
    { id: 'b', action: 'negotiate', label: 'Negotiate', subject: piece(1, 'token', 'militant'), to },
  ];
  const d = { ...decisionOf(game), seat: 0, kind: 'eyrie.decree', options };
  expect(whereToClick(d, viewFor(game.state, 0), namesFor(game))).toBe(
    'Click a roost with a violet edge on your board or a Militant enclave with a violet edge on the map.',
  );
});

test('a card that lets somebody move is not on their board, though the same words are printed there', () => {
  const game = realGame();
  const [faction] = game.state.seats.map((s) => s.faction);
  const d = decisionOf(game);
  expect(isOwnDoing(d, faction ?? '')).toBe(true);
  expect(isOwnDoing({ ...d, kind: 'marquise.march' }, 'marquise')).toBe(true);
  expect(isOwnDoing({ ...d, kind: 'league-of-adventurous-mice' }, 'marquise')).toBe(false);
  expect(isOwnDoing({ ...d, as: 2 }, 'marquise')).toBe(false);
});

test('Warm Sun Prophets: who is made to attack is named, in every label', () => {
  const table = { ...STANDARD, hirelings: ['prophets', 'patrol', 'spies'] };
  const { state } = startSession(setUp(['marquise', 'eyrie'], [1, 2, 3, 4], table));
  const view = viewFor(state, 0);
  const battle = { attacker: 1, defender: 0 } as unknown as NonNullable<Option['battle']>;
  const options: Option[] = [
    { id: 'a', action: 'battle', label: 'Make {player 1} attack', target: 0, battle },
    { id: 'b', action: 'drive', label: 'Send away', target: 1 },
  ];
  view.decisions = [
    {
      id: 'd',
      seat: 0,
      as: 2,
      kind: 'prophets.preach',
      lawRef: '22.2',
      prompt: '',
      options,
      unavailable: [],
    },
  ];
  const players = [{ id: 1, name: 'Bob', seat: 1 }] as RoomState['players'];
  const [decision] = withNamedLabels({ players, view }).view?.decisions ?? [];
  expect(decision && possibleNow(decision, 'marquise')).toEqual(['Make Bob attack', 'Send away']);
});

test('a hireling moves, even if the faction that decides for it marches', () => {
  const table = { ...STANDARD, hirelings: ['patrol', 'prophets', 'spies'] };
  const { state } = startSession(setUp(['marquise', 'eyrie'], [1, 2, 3, 4], table));
  const view = viewFor(state, 0);
  const players = [{ id: 1, name: 'Ann', seat: 0 }] as RoomState['players'];
  const names = makeNames(players, factionsOf(view), view);
  expect(possibleNow({ options: [option('move')], seat: 0 }, askedAs({ seat: 0 }, names))).toEqual(['March']);
  expect(possibleNow({ options: [option('move')], seat: 0 }, askedAs({ seat: 0, as: 2 }, names))).toEqual([
    'Move',
  ]);
});
const option = (action: string): Option => ({ id: action, action, label: action });

test('says where to click for each of two things to do', () => {
  const game = realGame();
  const own = viewFor(game.state, 0);
  const seats = own.seats.map((s) => (s.seat === 0 ? { ...s, faction: 'council' as const } : s));
  const at = { at: 'clearing', clearing: 'c1' } as const;
  const options: Option[] = [
    { id: 'place', action: 'placeLoyalists', label: 'Place Loyalists', to: at },
    { id: 'gain', action: 'gainLoyalist', label: 'Gain a Loyalist' },
  ];
  const d = { ...decisionOf(game), kind: 'council.closed', options };
  expect(whereToClick(d, { ...own, seats }, namesFor(game))).toBe(
    'To place Loyalists, click a clearing with a violet edge. To gain a Loyalist, click one with a violet edge on your board.',
  );
});

test('a building that was clicked on the board is asked where, not what to do with it', () => {
  const d = decisionOf(realGame());
  const sawmill = d.options.find((o) => o.subject?.type === 'piece' && o.subject.name === 'sawmill')?.subject;
  const thing = sawmill ? thingOf(sawmill) : '';
  const stage = clicked(d, thing);
  expect(title(stage, namesFor(realGame()), 'marquise')).toBe('Build a sawmill in which clearing?');
  expect(whereToClickNext(stage, viewFor(realGame().state, d.seat), namesFor(realGame()))).toBe(
    'Click a clearing with a violet edge.',
  );
});

describe('which warriors go', () => {
  const lone = (from: string, to: string, subject: Option['subject']): Option => ({
    id: `${JSON.stringify(subject)} ${from} ${to}`,
    action: 'move',
    label: 'Move',
    subject,
    from: { at: 'clearing', clearing: from },
    to: { at: 'clearing', clearing: to },
  });
  const warrior = { type: 'warrior', seat: 0 } as const;
  const warlord = { type: 'piece', seat: 0, kind: 'warrior', name: 'warlord' } as const;
  const game = startSession(setUp(['hundreds', 'eyrie'], [1, 2, 3, 4]));
  const ask = (options: Option[], kind = 'hundreds.move') => {
    const d = { ...decisionOf(game), seat: 0, kind, options };
    return { d, text: whereToClick(d, viewFor(game.state, 0), namesFor(game)) };
  };

  test('names their leader', () => {
    const both = [lone('c1', 'c2', warrior), lone('c1', 'c2', warlord)];
    expect(ask(both).text).toBe('To move, click warriors or the warlord with a violet edge.');
  });
  test('says so for a crafted card too', () => {
    const use = [lone('c1', 'c2', warrior), lone('c3', 'c2', warrior)].map((o) => ({
      ...o,
      action: 'use:cobbler-rabbit-1',
    }));
    expect(ask(use, 'turn.effect').text).toBe('To use Cobbler, click warriors with a violet edge.');
  });
  test('in a forest too', () => {
    const inForest = {
      ...lone('c1', 'c2', warrior),
      id: 'forest',
      from: { at: 'forest', forest: 'A' } as const,
    };
    expect(ask([lone('c1', 'c2', warrior), inForest]).text).toBe(
      'To move, click warriors with a violet edge.',
    );
  });
  test('a click on where all of them stand is no mistake', () => {
    const { d } = ask([lone('c1', 'c2', warrior), lone('c1', 'c2', warlord)]);
    const draft = { ...emptyDraft, decisionId: d.id, steps: [{ action: 'move' }] };
    const click = { type: 'thing', thing: 'clearing:c1' } as const;
    expect(perform(d, draft, click, () => null).draft.wrong).toBeNull();
  });
});

test('a building with one possible place, or several cards to show for it, is named in the question', () => {
  const game = realGame();
  const citadel = { type: 'piece', seat: 0, kind: 'building', name: 'citadel' } as const;
  const build = (at: string, card: string): Option => ({
    id: `${at} ${card}`,
    action: 'build',
    label: `Build a citadel by showing ${card}`,
    subject: citadel,
    to: { at: 'clearing', clearing: at },
    card,
  });
  const ask = (options: Option[]) => {
    const d = { ...decisionOf(game), options };
    const stage = clicked(d, thingOf(citadel));
    return title(stage, namesFor(game), 'duchy');
  };
  const [one, two] = ['anvil-fox-1', 'root-tea-mouse-1'];
  expect(ask([build('c1', one), build('c1', two), build('c5', one)])).toBe(
    'Build a citadel in which clearing?',
  );
  expect(ask([build('c1', one), build('c1', two)])).toMatch(/^Build a citadel in Fox 1.*which card\?$/);
  const { label, ...sawmill } = build('c1', one);
  expect(ask([{ ...sawmill, label: 'Build a sawmill' }])).toMatch(/^Build a sawmill in Fox 1.*\?$/);
});

test('a card chosen for a building that was clicked is not taken for something else', () => {
  const game = realGame();
  const roost = { type: 'piece', seat: 0, kind: 'building', name: 'roost' } as const;
  const build = (card: string): Option => ({
    id: `build ${card}`,
    action: 'build',
    label: 'Build a roost',
    subject: roost,
    to: { at: 'clearing', clearing: 'c1' },
    card,
  });
  const cards = ['anvil-fox-1', 'root-tea-mouse-1'];
  const spend = { id: 'spend', action: 'spend', label: 'Spend', card: 'anvil-fox-1' };
  const d = { ...decisionOf(game), options: [spend, ...cards.map(build)] };
  const { draft } = click(d, emptyDraft, thingOf(roost));
  const { chosen, draft: next } = click(d, draft, 'card:anvil-fox-1');
  const after = stageOf(d, next);
  expect(chosen?.optionId ?? ('option' in after && after.option.id)).toBe('build anvil-fox-1');
});

test('a click where only one thing is possible begins it, and another click changes that', () => {
  const game = realGame();
  const march = (from: string, to: string): Option => ({
    id: `${from} ${to}`,
    action: 'move',
    label: 'March',
    subject: { type: 'warrior', seat: 0 },
    from: { at: 'clearing', clearing: from },
    to: { at: 'clearing', clearing: to },
  });
  const other = { id: 'recruit', action: 'recruit', label: 'Recruit' };
  const options = [march('c1', 'c5'), march('c9', 'c5'), march('c1', 'c12'), march('c9', 'c12'), other];
  const d = { ...decisionOf(game), options };
  const names = namesFor(game);
  const { draft } = click(d, emptyDraft, 'clearing:c12');
  expect(title(stageOf(d, draft), names, 'marquise')).toMatch(/^March to Rabbit 12.* from which clearing\?$/);
  expect([...marksFor(d, draft).legal].sort()).toEqual(['clearing:c1', 'clearing:c9']);
  const instead = click(d, draft, 'clearing:c5').draft;
  expect(title(stageOf(d, instead), names, 'marquise')).toMatch(/^March to Mouse 5.* from which clearing\?$/);
  expect(click(d, draft, 'clearing:c12').draft).toEqual(emptyDraft);
  expect(perform(d, draft, { type: 'back' }, () => null).draft).toEqual(emptyDraft);
  // Also after a button.
  const begun = { ...emptyDraft, decisionId: d.id, steps: [{ action: 'move' }] };
  const chosen = click(d, begun, 'clearing:c1').draft;
  expect(chosen.steps).toHaveLength(2);
  expect(click(d, chosen, 'clearing:c1').draft.steps).toEqual([{ action: 'move' }]);
});
