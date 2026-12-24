import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game, Hooks } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { giveCard, useHelper } from '../../rules/cards.ts';
import { inClearing, removePieces } from '../../rules/pieces.ts';
import {
  handOf,
  isEnemy,
  isPresent,
  matchesClearing,
  mayChange,
  placeName,
  suitsOf,
} from '../../rules/queries.ts';
import { PLOT, PLOTS, type Plot } from './board.ts';
import { say } from './plots.ts';
import { faceDown, plotAt } from './state.ts';

const LAW = '13.2.4';
type Exposing = { seat: Seat; by: Seat; at: ClearingId; guess: Plot | null };

/** Law 13.2.4: what an enemy may do in their own turn. The guess is asked for next. */
export const forOthers: NonNullable<Hooks['forOthers']> = {
  options(g, { seat }, who) {
    if (!isEnemy(g, who, seat) || handOf(g, who).length === 0) return { options: [], unavailable: [] };
    const near = faceDown(g, seat).filter((at) => isPresent(g, at, who) && mayChange(g, who, at));
    const places = near.filter((at) => handOf(g, who).some((card) => matchesClearing(g, card, at)));
    const missing =
      near.length > 0 && places.length === 0
        ? [
            {
              action: 'expose',
              reason: 'You have no card that matches a clearing with a plot and your pieces.',
              lawRef: LAW,
            },
          ]
        : [];
    return {
      options: places.map(
        (at): Option => ({
          id: `expose:${seat}:${at}`,
          action: 'expose',
          label: 'Guess the plot',
          subject: { type: 'piece', seat, kind: 'token', name: PLOT },
          to: inClearing(at),
        }),
      ),
      unavailable: missing,
    };
  },
  take(c, { seat }, by, o) {
    if (o.action !== 'expose' || !o.id.startsWith(`expose:${seat}:`) || o.to?.at !== 'clearing') return false;
    c.push('corvid.expose', 'guess', { seat, by, at: o.to.clearing, guess: null } satisfies Exposing);
    return true;
  },
};

const NAMES: Record<Plot, string> = { bomb: 'Bomb', snare: 'Snare', extortion: 'Extortion', raid: 'Raid' };
const cardsFor = (g: Game, { by, at }: Exposing) =>
  handOf(g, by).filter((card) => matchesClearing(g, card, at));

/** First which plot, then with which card. Nothing happens before both are chosen. */
export const expose: FrameHandler = {
  enter(c, f) {
    const x = f.data as Exposing;
    const options = x.guess
      ? cardsFor(c, x).map((card): Option => ({ id: `show:${card}`, action: 'show', label: 'Show', card }))
      : PLOTS.map((plot): Option => ({ id: `guess:${plot}`, action: `guess-${plot}`, label: NAMES[plot] }));
    c.ask({
      seat: x.by,
      kind: 'corvid.expose',
      lawRef: LAW,
      prompt: x.guess
        ? `Show the Corvids a card for your guess, ${x.guess}. They keep it if you are wrong.`
        : `What is the plot in ${placeName(c, x.at)}?`,
      options: [...options, { id: 'back', action: 'back', label: 'Do something else' }],
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    const x = f.data as Exposing;
    if (o.action === 'back') return c.pop();
    const guess = PLOTS.find((plot) => o.action === `guess-${plot}`);
    if (guess) return c.goto('card', { ...x, guess } satisfies Exposing);
    if (!x.guess || !o.card) throw new Error(`${o.id} is no guess`);
    c.pop();
    resolve(c, x, x.guess, o.card);
  },
};

function resolve(c: Ctx, { seat, by, at }: Exposing, guess: Plot, card: string) {
  const isRight = plotAt(c, seat, at)?.plot === guess;
  say(c, seat, { type: 'exposed', at, by, guess, isRight, card });
  if (!isRight) giveCard(c, by, card, { zone: 'hand', seat });
  useHelper(c, by, card, suitsOf(c, at));
  if (isRight) removePieces(c, 'effect', [{ seat, kind: 'token', name: PLOT, count: 1, at, by }]);
}
