import { type Session, viewFor } from '@root/engine';
import { expect, test } from 'vitest';
import { act, decisionOf, realGame, vagabondGame } from '../test/fixtures.ts';
import { whereToClick, whereToClickThem } from './whereToClick.ts';

const asked = (game: Session) => {
  const d = decisionOf(game);
  return whereToClick(d, viewFor(game.state, d.seat));
};

test('names the part of the table that answers a question', () => {
  const daylight = realGame();
  expect(asked(daylight)).toBe('Use your board, the map and your cards.');
  expect(asked(vagabondGame())).toBe('Click a lit clearing or a lit forest.');
  const move = decisionOf(daylight).options.find((o) => o.action === 'move');
  expect(asked(act(daylight, move?.id ?? '', 1))).toBe('Click a lit clearing.');
});

test('says nothing when only buttons will do', () => {
  const game = realGame();
  const d = { ...decisionOf(game), kind: 'battle.effect', options: [] };
  expect(whereToClick(d, viewFor(game.state, 0))).toBeNull();
});

test('several things at once', () => {
  const view = viewFor(realGame().state, 0);
  const [card] = view.hand;
  expect(whereToClickThem([{ thing: `card:${card}` }], view, 2)).toBe('Click them in your hand.');
  expect(whereToClickThem([{ thing: 'item:x:boot' }], view, 1)).toBe('Click it on your board.');
});
