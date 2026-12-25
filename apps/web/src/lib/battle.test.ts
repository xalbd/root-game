import type { BattleView } from '@root/engine';
import { expect, test } from 'vitest';
import { STEPS, stepOf } from './battle.ts';

test('sending banished warriors away is part of the hits (Law 17.6.1.1)', () => {
  const at = (stage: string) => STEPS[stepOf({ stage } as BattleView)];
  expect(['ambush', 'foil', 'roll', 'afterRoll', 'hits', 'banish', 'end'].map(at)).toEqual([
    'Ambush',
    'Ambush',
    'Dice',
    'Effects',
    'Hits',
    'Hits',
    'Hits',
  ]);
});
