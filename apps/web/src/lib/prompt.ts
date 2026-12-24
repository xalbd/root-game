import { type Decision, namePlayers } from '@root/engine';
import { isNextStep } from './choose.ts';
import type { Names } from './names.ts';

/** Nothing else can be done now than going on. */
export const isOnlyNextStep = (d: Decision) =>
  d.options.length === 1 && d.options.every((o) => isNextStep(d, o.action));

/** What is asked. Actions that can't be done are not worth naming. */
export const promptOf = (d: Decision, { seat }: Pick<Names, 'seat'>) =>
  isOnlyNextStep(d) ? `Nothing left to do here. ${d.options[0]?.label}.` : namePlayers(d.prompt, seat);
