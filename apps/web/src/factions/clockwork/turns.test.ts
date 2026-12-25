import { type AutomatonSummary, type CardSuit, CLOCKWORK, DUTY, rules } from '@root/engine';
import { expect, test } from 'vitest';
import { nextStep, turnOf } from './turns.ts';

const PHASES = ['birdsong', 'daylight', 'evening'] as const;

test.each(CLOCKWORK)('the board of %s has words for every step, in its order', (bot) => {
  const automaton = rules.factions[bot]?.automaton;
  if (!automaton) throw new Error('not a bot');
  const summary = {
    level: 'nightmare',
    traits: Object.keys(automaton.traits),
    step: null,
    character: Object.keys(automaton.characters ?? {})[0],
    ministers: Object.keys(DUTY).map((id) => ({ id, swayed: true })),
    plan: ['explore', 'quest', 'aid', 'battle', 'repair', 'special'],
  } as unknown as AutomatonSummary;
  for (const phase of PHASES) {
    const orders: (CardSuit | null)[] = ['bird', 'fox', null];
    const shown = orders.map((order) => turnOf(bot, summary, order)[phase].map((line) => line.step));
    const missing = automaton.script[phase].filter(({ name }) => !shown.flat().includes(name));
    expect(missing).toEqual([]);
    const names = automaton.script[phase].map((step) => step.name);
    for (const steps of shown) {
      const places = steps.map((step) => names.indexOf(step));
      if (bot !== 'clockwork-vagabot') expect(places).toEqual(places.toSorted((a, b) => a - b));
    }
  }
});

test('the bar at the top says what a bot does next, also where its step has a name of its own', () => {
  const at = (step: string | null) => nextStep({ step } as unknown as AutomatonSummary);
  expect(at('Battle')).toBe('Battle');
  expect(at('Challenging')).toBe('Place 2 more warriors');
  expect(at(null)).toBeNull();
});
