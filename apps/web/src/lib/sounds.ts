import type { PublicEvent } from '@root/engine';
import { motionsOf } from './motion.ts';

/*
 * What the table sounds like, from the same events of the log that the screen shows. The server has already taken out of
 * them what this viewer may not know, and a hidden card sounds like any other.
 */

/** Recordings in public/sounds. Of those with a number, any will do. */
export const RECORDINGS = {
  wood: ['wood-1', 'wood-2', 'wood-3', 'wood-4'],
  building: ['building-1', 'building-2'],
  token: ['token-1', 'token-2'],
  card: ['card-1', 'card-2', 'card-3'],
  shuffle: ['shuffle'],
  dice: ['dice-1', 'dice-2', 'dice-3'],
  item: ['item'],
  craft: ['craft'],
  damage: ['damage'],
  stones: ['stones'],
  sword: ['sword'],
  slash: ['slash'],
  drum: ['drum'],
  pluck: ['pluck'],
} as const;
export type Recording = keyof typeof RECORDINGS;

export interface Sound {
  what: Recording;
  /** Milliseconds from now. */
  after: number;
  /** 1 is as loud as a warrior put down. */
  loud: number;
  /** In semitones above or below the recording. Without it, no two sound quite alike. */
  pitch?: number;
}

/** As long after each other as ui/Motions.tsx and ui/Flights.tsx show them, and when what moves gets there. */
const STEP = 250;
const MAX_WAIT = 1500;
const MOVED = 510;
const ARRIVED = 400;
const CARD_STEP = 120;
/** The dice lie still, and what they did follows. */
const DICE = 250;
const AFTER_DICE = 750;
/** A handful sounds like a handful, however many there are. */
const MOST_PIECES = 3;
const MOST_CARDS = 5;
const MOST_POINTS = 5;

const PIECE = { warrior: 'wood', pawn: 'wood', building: 'building', token: 'token' } as const;
/** Any of these after each other sound well. */
const SCALE = [0, 2, 4, 7, 9];

interface How {
  /** The player has just put it there themselves. */
  dropped?: boolean;
  /** Nothing is seen on its way. */
  still?: boolean;
}

export function soundsOf(events: PublicEvent[], { dropped = false, still = false }: How = {}): Sound[] {
  const sounds: Sound[] = [];
  const add = (what: Recording, after: number, loud = 1, pitch?: number) =>
    sounds.push({ what, after, loud, ...(pitch === undefined ? {} : { pitch }) });
  let steps = 0;
  let cards = 0;
  let points = 0;
  let isRolled = false;

  for (const e of events) {
    const motions = motionsOf(e);
    if (motions.length > 0) {
      // They are already there, so they are not shown moving either.
      const isPut = dropped && motions[0]?.type === 'move';
      const wait = isPut ? 0 : Math.min(MAX_WAIT, steps++ * STEP);
      const start = isRolled ? Math.max(wait, AFTER_DICE) : wait;
      let n = 0;
      for (const { type, kind, count } of motions) {
        const travel = still || isPut ? 0 : type === 'move' ? MOVED : type === 'arrive' ? ARRIVED : 0;
        for (let i = 0; i < count && n < MOST_PIECES; i++, n++)
          // What is taken off the map topples.
          add(
            PIECE[kind],
            start + travel + n * 70,
            type === 'leave' ? 0.7 : 1,
            type === 'leave' ? -5 : undefined,
          );
      }
    }
    switch (e.type) {
      case 'cardMoved':
        if (cards < MOST_CARDS) add('card', cards * CARD_STEP, 0.6);
        cards++;
        break;
      case 'itemMoved':
        if (cards < MOST_CARDS) add('item', cards * CARD_STEP + (still ? 0 : MOVED), 0.5);
        cards++;
        break;
      case 'deckShuffled':
        add('shuffle', 0, 0.5);
        break;
      case 'cardCrafted':
        add('craft', 0, 0.6);
        add('craft', 180, 0.7);
        break;
      case 'itemsChanged':
        if (e.damaged) add('damage', isRolled ? AFTER_DICE : 0, 0.8);
        break;
      case 'tokenTurned':
        add('token', 0);
        break;
      case 'landmarkPlaced':
      case 'pathOpened':
        add('building', 0);
        break;
      case 'ruinRemoved':
      case 'clearingScorched':
        add('stones', 0, 0.8);
        break;
      case 'battleStarted':
        add('sword', 0, 0.45);
        add('drum', 60, 1.1);
        break;
      case 'ambushPlayed':
        add('slash', 0, 0.6);
        add('drum', 150, 1.1);
        break;
      case 'diceRolled':
        isRolled = true;
        add('dice', DICE, 1.3);
        break;
      case 'scored':
        points += e.points;
        break;
    }
  }
  const last = Math.max(0, ...sounds.map((s) => s.after));
  const notes = Math.min(MOST_POINTS, Math.abs(points));
  for (let i = 0; i < notes; i++)
    add('pluck', last + 200 + i * 90, 0.5, points > 0 ? 12 + (SCALE[i] ?? 0) : 7 - (SCALE[i] ?? 0));
  return sounds;
}

const tune = (notes: [after: number, pitch: number][]): Sound[] =>
  notes.map(([after, pitch]) => ({ what: 'pluck', after, loud: 0.9, pitch }));

/** What has to be heard even when the game is out of sight. */
export const SIGNALS = {
  /** Your turn begins. */
  turn: tune([
    [300, 5],
    [440, 9],
    [580, 12],
    [580, 0],
  ]),
  /** Somebody waits for your answer. */
  asked: tune([
    [200, 12],
    [340, 9],
  ]),
  over: tune([
    [900, 0],
    [1050, 4],
    [1200, 7],
    [1350, 12],
    [1650, 9],
    [1800, 12],
    [1800, 0],
    [1800, 16],
  ]),
} as const;
export type Signal = keyof typeof SIGNALS;

export interface Moment {
  /** The number of this turn if it is yours. */
  yourTurn: number | null;
  /** What this player is asked now. */
  asked: string | null;
  isOver: boolean;
}

/** The one thing to call the player for. In their own turn they are at it already, unless they have looked away. */
export function signalFor(before: Moment, now: Moment, isAway: boolean): Signal | null {
  if (now.isOver) return before.isOver ? null : 'over';
  // An undo leads back to an earlier turn, which is no new one.
  if (now.yourTurn !== null && now.yourTurn > (before.yourTurn ?? 0)) return 'turn';
  const isNew = now.asked !== null && before.asked === null;
  return isNew && (now.yourTurn === null || isAway) ? 'asked' : null;
}
