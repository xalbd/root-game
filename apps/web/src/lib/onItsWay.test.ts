import { expect, test } from 'vitest';
import { decisionOf, newGame } from '../test/fixtures.ts';
import { emptyDraft, type Picks } from './choose.ts';
import { onItsWay } from './onItsWay.ts';

const decision = decisionOf(newGame(2));
const after = (...steps: Picks[]) => onItsWay(decision, { ...emptyDraft, decisionId: decision.id, steps });

test('an army is on its way once all that is open is where it goes', () => {
  const move = decision.options.find((o) => o.action === 'move');
  if (move?.from?.at !== 'clearing') throw new Error('no move');
  const from = `clearing:${move.from.clearing}`;
  expect(after()).toBeNull();
  expect(after({ action: 'move' }, { from })).toEqual({ thing: 'warrior:0', from });
  expect(after({ action: 'move' }, { from }, { id: move.id })).toBeNull();
  expect(onItsWay(null, emptyDraft)).toBeNull();
  // Nothing has to be begun if there is only one that can move.
  const options = decision.options.filter((o) => o.action === 'move' && o.from?.at === 'clearing');
  const fromOne = options.filter((o) => JSON.stringify(o.from) === JSON.stringify(move.from));
  expect(onItsWay({ ...decision, kind: 'move', options: fromOne }, emptyDraft)).toEqual({
    thing: 'warrior:0',
    from,
  });
});
