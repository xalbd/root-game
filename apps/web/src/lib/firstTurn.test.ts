import type { Decision, PlayerView } from '@root/engine';
import { expect, test } from 'vitest';
import { factionUi } from '../factions/index.ts';
import { firstTurnHint, setupHint } from './firstTurn.ts';

const FACTIONS = ['marquise', 'eyrie', 'alliance', 'vagabond'];

const viewAt = (seat: number, number: number, you: number | null = 2) =>
  ({
    you,
    seats: FACTIONS.map((faction, i) => ({ seat: i, faction })),
    turn: { seat, number, phase: 'birdsong' },
  }) as unknown as PlayerView;
const asked = (kind: string, ...actions: string[]) =>
  ({ kind, options: actions.map((action) => ({ action })) }) as unknown as Decision;

test('only in the first turn that is your own', () => {
  expect(firstTurnHint(asked('turn.action'), viewAt(2, 3))).toContain('Spread sympathy');
  expect(firstTurnHint(asked('turn.action'), viewAt(2, 7))).toBeNull();
  expect(firstTurnHint(asked('turn.action'), viewAt(1, 2))).toBeNull();
  expect(firstTurnHint(asked('turn.action'), viewAt(2, 3, null))).toBeNull();
});

test('in the two turns after it, the most important of what is new', () => {
  expect(firstTurnHint(asked('turn.action', 'spread', 'revolt'), viewAt(2, 7))).toContain('2 supporters');
  expect(firstTurnHint(asked('turn.action', 'spread'), viewAt(2, 11))).toContain('before you can revolt');
  expect(firstTurnHint(asked('turn.action', 'spread'), viewAt(2, 15))).toBeNull();
});

test('what is worth knowing can depend on how things stand', () => {
  const at = (seat: number, summary: object, options: object[]) => {
    const view = viewAt(seat, seat + 5, seat);
    Object.assign(view.seats[seat] as object, { summary });
    return firstTurnHint({ kind: 'x', options } as unknown as Decision, view);
  };
  const decree = (...cards: (string | null)[]) => ({
    decree: { recruit: cards.map((card) => ({ card, done: false })), move: [], battle: [], build: [] },
  });
  expect(at(1, decree(null), [{ action: 'addToDecree' }])).toContain('starts again');
  expect(at(1, decree(null, 'sappers-1'), [{ action: 'addToDecree' }])).toContain('are still in the Decree');

  const aid = (status: string) => at(3, { relationships: { 0: { status } } }, [{ action: 'aid', target: 0 }]);
  expect(aid('indifferent')).toContain('scores 1 point');
  expect(aid('friendly1')).toContain('in the same turn');
  expect(aid('hostile')).toBeNull();
});

test('nothing about a question that explains itself', () => {
  expect(firstTurnHint(asked('hand.discard'), viewAt(2, 3))).toBeNull();
});

test('before the first turn, whoever is first to play', () => {
  expect(setupHint(asked('marquise.keep'), viewAt(0, 1, 0))).toContain('your keep');
  expect(setupHint(asked('vagabond.forest'), viewAt(0, 1, 3))).toContain('Ruins');
  expect(setupHint(asked('eyrie.turmoil'), viewAt(1, 9, 1))).toContain('emptied');
});

test('who drafts last has nobody after them', () => {
  const drafting = (...factions: string[]) =>
    setupHint(asked('undrafted.choose'), {
      ...viewAt(0, 1, 0),
      seats: factions.map((faction, seat) => ({ seat, faction })),
    } as unknown as PlayerView);
  expect(drafting('undrafted', 'undrafted', 'eyrie')).toContain('the players after you');
  expect(drafting('undrafted', 'marquise', 'eyrie')).toContain('You choose last');
});

test.each(FACTIONS)('the hints of %s are for questions it is asked', (faction) => {
  const { firstTurn = {}, soon = {}, setup = {}, deciding, actions } = factionUi(faction);
  const known = ['birdsong', 'daylight', 'evening', 'battle.hits', ...Object.keys(deciding)];
  expect(Object.keys(firstTurn).length).toBeGreaterThan(0);
  for (const action of Object.keys(soon)) expect(Object.keys(actions)).toContain(action);
  for (const kind of Object.keys({ ...firstTurn, ...setup })) expect(known).toContain(kind);
});
