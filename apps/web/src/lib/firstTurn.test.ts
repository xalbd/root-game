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
const asked = (kind: string) => ({ kind }) as Decision;

test('only in the first turn that is your own', () => {
  expect(firstTurnHint(asked('turn.action'), viewAt(2, 3))).toContain('Spread sympathy');
  expect(firstTurnHint(asked('turn.action'), viewAt(2, 7))).toBeNull();
  expect(firstTurnHint(asked('turn.action'), viewAt(1, 2))).toBeNull();
  expect(firstTurnHint(asked('turn.action'), viewAt(2, 3, null))).toBeNull();
});

test('nothing about a question that explains itself', () => {
  expect(firstTurnHint(asked('hand.discard'), viewAt(2, 3))).toBeNull();
});

test('before the first turn, whoever is first to play', () => {
  expect(setupHint(asked('marquise.keep'), viewAt(0, 1, 0))).toContain('your keep');
  expect(setupHint(asked('vagabond.forest'), viewAt(0, 1, 3))).toContain('Ruins');
  expect(setupHint(asked('eyrie.turmoil'), viewAt(1, 9, 1))).toContain('emptied');
});

test.each(FACTIONS)('the hints of %s are for questions it is asked', (faction) => {
  const { firstTurn = {}, setup = {}, deciding } = factionUi(faction);
  const known = ['birdsong', 'daylight', 'evening', 'battle.hits', ...Object.keys(deciding)];
  expect(Object.keys(firstTurn).length).toBeGreaterThan(0);
  for (const kind of Object.keys({ ...firstTurn, ...setup })) expect(known).toContain(kind);
});
