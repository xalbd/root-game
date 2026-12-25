import {
  type CardSuit,
  type CONSPIRACIES,
  type CorvidEvent,
  type DrillbitEvent,
  type LizardEvent,
  MINISTERS,
  type Plot,
  type RobotEvent,
} from '@root/engine';
import { count } from '../../lib/names.ts';
import { sentence as corvid } from '../corvid/words.ts';
import { sentence as duchy } from '../duchy/words.ts';
import { sentence as riverfolk, kept as toRiverfolk } from '../riverfolk/words.ts';
import type { FactionUi } from '../types.ts';

type Sentence = FactionUi['sentence'];

/** Rootbotics 11.7 */
export const PLOT_DOES: Record<Plot, string> = {
  bomb: 'Flipped: removes all enemies there',
  snare: 'Enemies can’t be placed there or leave',
  extortion: 'Flipped: discard a card. 1 point a turn',
  raid: 'Removed: warriors in all clearings around',
};
/** Rootbotics 8.4.2 */
export const CONSPIRACY: Record<(typeof CONSPIRACIES)[number], { name: string; text: string }> = {
  convert: { name: 'Convert', text: 'Replaces an enemy warrior in a clearing of the order with its own.' },
  crusade: {
    name: 'Crusade',
    text: 'Battles in each clearing of the order where it has 2 warriors or more.',
  },
  sanctify: {
    name: 'Sanctify',
    text: 'Replaces an enemy building in a clearing of the order with a garden.',
  },
};

const ANIMALS: Record<CardSuit, string> = {
  fox: 'Foxes',
  rabbit: 'Rabbits',
  mouse: 'Mice',
  bird: 'Birds',
  frog: 'Frogs',
};

const isLoss = (e: DrillbitEvent) => e.type === 'ministerLost';
/** No crown is gone for good. */
export const drillbits: Sentence = (e, words) =>
  isLoss(e as DrillbitEvent)
    ? `The ${MINISTERS[(e as DrillbitEvent).minister].name} left ${words.seat}.`
    : duchy(e, words);
export const cogwheels: Sentence = (event, words) => {
  const e = event as CorvidEvent;
  if (e.type === 'replaced')
    return `${words.seat} put a face-up ${e.plot} in its place in ${words.clearing(e.at)}.`;
  return corvid(event, words);
};
export const lizards: Sentence = (event, { seat }) => {
  const e = event as LizardEvent;
  return e.type === 'ordered' ? `${ANIMALS[e.suit]} are the order of ${seat} now.` : null; // the battles and pieces say the rest
};
export const robots: Sentence = (event, words) => {
  const e = event as RobotEvent;
  if (e.type === 'serviceBought') return riverfolk(e, words);
  if (!e.shield && !e.sword) return null;
  const why = [e.shield && 'nobody has paid them', e.sword && 'their supply is empty'].filter(Boolean);
  return `${words.seat} turned to Protectionism, because ${why.join(' and ')}.`;
};
/** Their warriors never become funds. */
export const paid: FactionUi['kept'] = (events, words, previous) => {
  const [first] = events;
  if (!first || first.to !== null) return toRiverfolk(events, words, previous);
  const total = events.reduce((n, e) => n + e.count, 0);
  const whose = first.owner === first.seat ? 'their own supply' : words.player(first.owner);
  return `${words.seat} returned ${count(total, 'warrior')} from Payments to ${whose}.`;
};
