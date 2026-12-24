import { getCard } from '../../content/index.ts';
import type { Option, Refused } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat, Suit } from '../../core/types.ts';
import { consequence, helperNote, spend } from '../../rules/cards.ts';
import { inClearing, placePieces, removePieces } from '../../rules/pieces.ts';
import {
  adjacentTo,
  canPlace,
  at as clearing,
  clearingsOf,
  enemiesOf,
  handOf,
  inSupply,
  matchesClearing,
  mayChange,
  placesOf,
  removableAt,
  suitsOf,
  warriorsAt,
} from '../../rules/queries.ts';
import { because, cannotPlace, refusedPlaces } from '../../rules/refusals.ts';
import { type Choices, orElse, unavailable } from '../choices.ts';
import { MOB } from './board.ts';
import { gain } from './hoard.ts';
import { hasMob, hasMood, say, warlordAt } from './state.ts';

const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];

/** Mobs that can do something where they are (Law 17.2.3). */
const strikers = (g: Game, seat: Seat) => placesOf(g, seat, MOB).filter((at) => mayChange(g, seat, at));
/** Law 14.4.1, the first part: enemy buildings and tokens. All mobs strike at once. */
export function raze(c: Ctx, seat: Seat) {
  const pieces = strikers(c, seat).flatMap((at) =>
    enemiesOf(c, seat)
      .flatMap((x) => removableAt(c, at, x))
      .filter((p) => p.kind !== 'warrior')
      .map((p) => ({ ...p, at, by: seat })),
  );
  if (pieces.length === 0) return;
  c.emit({ type: 'named', seat, name: 'Raze' });
  removePieces(c, 'effect', pieces);
}
/** The second part. A ruin has a single item, because there is at most one Vagabond (9.7.1). */
export function plunder(c: Ctx, seat: Seat) {
  for (const at of strikers(c, seat)) {
    const [item] = clearing(c, at).ruin?.items ?? [];
    if (!item) continue;
    c.emit({ type: 'named', seat, name: 'Raze' });
    gain(c, seat, { ...item }, { zone: 'ruin', clearing: at });
    if (clearing(c, at).ruin?.items.length === 0) c.emit({ type: 'ruinRemoved', at });
  }
}

/** Where a mob can go after this roll: next to another one, where there is none yet. */
const reached = (g: Game, seat: Seat, suit: Suit): ClearingId[] =>
  inSupply(g, seat, MOB) === 0
    ? []
    : clearingsOf(g).filter(
        (at) =>
          suitsOf(g, at).includes(suit) &&
          !hasMob(g, seat, at) &&
          canPlace(g, seat, MOB, at) &&
          adjacentTo(g, at, seat).some((next) => hasMob(g, seat, next)),
      );

type Spread = { seat: Seat; suit: Suit; lawRef: string };
/** Roll the mob die and place a mob accordingly. */
export function rollMobDie(c: Ctx, seat: Seat, lawRef: string) {
  if (inSupply(c, seat, MOB) === 0 || placesOf(c, seat, MOB).length === 0) return;
  const suit = SUITS[c.random(SUITS.length)] as Suit;
  say(c, seat, { type: 'mobRolled', suit });
  c.push('hundreds.spread', 'place', { seat, suit, lawRef } satisfies Spread);
}
export const spread: FrameHandler = {
  enter(c, f) {
    const { seat, suit, lawRef } = f.data as Spread;
    const places = reached(c, seat, suit);
    const [only] = places;
    if (!only || places.length === 1) {
      c.pop();
      if (only) placePieces(c, seat, MOB, only);
      return;
    }
    c.ask({
      seat,
      kind: 'hundreds.spread',
      lawRef,
      prompt: `The mob die shows a ${suit}. Choose where the next mob gathers.`,
      options: places.map((at) => ({ id: `mob:${at}`, action: 'placeMob', ...mobTo(seat, at) })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
    c.pop();
    placePieces(c, seat, MOB, o.to.clearing);
  },
};
const mobTo = (seat: Seat, at: ClearingId) =>
  ({
    label: 'Place a mob',
    subject: { type: 'piece', seat, kind: 'token', name: MOB },
    from: { at: 'supply', seat },
    to: inClearing(at),
  }) satisfies Partial<Option>;

const INCITE = '14.6.1';
export function inciteOptions(g: Game, seat: Seat): Choices {
  if (inSupply(g, seat, MOB) === 0) return unavailable('incite', 'All your mobs are on the map.', INCITE);
  const places = clearingsOf(g).filter(
    (at) => warriorsAt(g, at, seat) > 0 && !hasMob(g, seat, at) && canPlace(g, seat, MOB, at),
  );
  if (places.length === 0)
    return unavailable('incite', 'There is already a mob wherever you have warriors.', INCITE);
  const options = places.flatMap((at) =>
    handOf(g, seat)
      .filter((card) => matchesClearing(g, card, at))
      .map((card) => ({
        id: `incite:${at}:${card}`,
        action: 'incite',
        ...mobTo(seat, at),
        label: `Incite a mob for ${getCard(card).name}`,
        card,
        ...consequence(helperNote(g, seat, card, suitsOf(g, at))),
      })),
  );
  return orElse(options, () =>
    unavailable('incite', 'You have no card that matches a clearing with your warriors.', INCITE),
  );
}
export const refusedIncites = (g: Game, seat: Seat): Refused[] =>
  refusedPlaces(g, 'incite', MOB, (at) => {
    if (inSupply(g, seat, MOB) === 0) return because('All your mobs are on the map.', INCITE);
    if (hasMob(g, seat, at)) return because('There is a mob already.', INCITE);
    if (warriorsAt(g, at, seat) === 0) return because('You need a warrior there.', INCITE);
    const no = cannotPlace(g, seat, MOB, at);
    if (no) return no;
    return handOf(g, seat).some((card) => matchesClearing(g, card, at))
      ? null
      : because('You have no card that matches the clearing.', INCITE);
  });

const JUBILANT = '14.7.3';
const ROLLS = 4;
export function takeIncite(c: Ctx, seat: Seat, o: Option) {
  if (o.to?.at !== 'clearing' || o.card === undefined) throw new Error(`${o.id} incites nobody`);
  const at = o.to.clearing;
  if (hasMood(c, seat, 'jubilant') && warlordAt(c, seat) === at)
    c.push('hundreds.jubilant', 'ask', { seat, left: ROLLS });
  c.emit({ type: 'named', seat, name: 'Incite' });
  spend(c, seat, o.card, suitsOf(c, at));
  placePieces(c, seat, MOB, at);
}
export const jubilant: FrameHandler = {
  enter(c, f) {
    const { seat, left } = f.data as { seat: Seat; left: number };
    if (left === 0 || SUITS.every((suit) => reached(c, seat, suit).length === 0)) return c.pop();
    c.ask({
      seat,
      kind: 'hundreds.jubilant',
      lawRef: JUBILANT,
      prompt: `Jubilant: roll the mob die to place another mob? (${left} left)`,
      options: [
        { id: 'roll', action: 'rollMob', label: 'Roll the mob die' },
        { id: 'stop', action: 'stop', label: 'No more mobs' },
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    if (o.action === 'stop') return c.pop();
    const { left } = f.data as { left: number };
    c.goto('ask', { seat, left: left - 1 });
    rollMobDie(c, seat, JUBILANT);
  },
};
