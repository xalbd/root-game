import { getCard } from '../content/index.ts';
import type { Option } from '../core/decisions.ts';
import type { Ctx, Game } from '../core/module.ts';
import type { CardId, Seat, Victory } from '../core/types.ts';
import { consequence, helperNote, spend } from './cards.ts';
import { seatOf, some, sourcesOf } from './hooks.ts';
import { doesRule, handOf, mapOf, matchesSuit, riverside, ruledBy, suitsOf } from './queries.ts';
import { win } from './score.ts';

export const MIN_POINTS = 10;

/** Law 3.3.1.1 and 3.3.1.2, at the start of Birdsong. */
export function checkDominance(c: Ctx, seat: Seat) {
  if (meetsGoal(c, seat)) win(c, seat);
}
export function meetsGoal(g: Game, seat: Seat): boolean {
  const { victory } = seatOf(g, seat);
  if (victory.type !== 'dominance') return false;
  const { suit } = victory;
  if (suit === 'bird') {
    return mapOf(g).opposites.some((pair) => pair.every((corner) => doesRule(g, seat, corner)));
  }
  if (suit === 'frog') {
    // 16.2.2.1: only an enclave makes a frog clearing.
    const river = riverside(g);
    return ruledBy(g, seat).filter((at) => river.includes(at) && suitsOf(g, at).includes('frog')).length >= 2;
  }
  return ruledBy(g, seat).filter((at) => suitsOf(g, at).includes(suit)).length >= 3;
}

export function dominanceOptions(g: Game, seat: Seat): Option[] {
  const hand = handOf(g, seat);
  const isDominance = (card: CardId) => getCard(card).kind === 'dominance';
  const st = seatOf(g, seat);
  const mayActivate = st.victory.type === 'points' && st.score >= MIN_POINTS;
  return [
    ...(mayActivate ? hand.filter(isDominance) : []).flatMap((card) => activations(g, seat, card)),
    ...g.s.available.flatMap((card) =>
      // 3.3.4: only a bird card can pay for the bird one.
      hand
        .filter((paid) => matchesSuit(g, paid, getCard(card).suit))
        .map(
          (paid): Option => ({
            id: `dominance:take:${card}:${paid}`,
            action: 'takeDominance',
            label: `Take ${getCard(card).name} for ${getCard(paid).name}`,
            subject: { type: 'card', card },
            from: { at: 'available' },
            to: { at: 'hand', seat },
            card: paid,
            ...consequence(helperNote(g, seat, paid, [getCard(card).suit])),
          }),
        ),
    ),
  ];
}

function activations(g: Game, seat: Seat, card: CardId): Option[] {
  const { name } = getCard(card);
  const base: Option = {
    id: `dominance:activate:${card}`,
    action: 'activateDominance',
    label: `Activate ${name}`,
    subject: { type: 'card', card },
    from: { at: 'hand', seat },
    to: { at: 'play', seat },
  };
  if (!some(g, seat, (h) => h.formsCoalitions)) return [base];
  return coalitionPartners(g, seat).map((target) => ({
    ...base,
    id: `${base.id}:${target}`,
    action: 'formCoalition',
    label: `Use ${name} to form a coalition with`,
    target,
  }));
}

/**
 * Law 9.2.8: in a game of four or more, whoever has the fewest points and isn't in a coalition. A player without a
 * score marker has no points to compare, so they are left out on both counts (FAQ on 9.2.8).
 */
export function coalitionPartners(g: Game, seat: Seat): Seat[] {
  if (g.s.seats.length < 4) return [];
  const others = [...g.s.seats.keys()].filter((x) => x !== seat && seatOf(g, x).victory.type === 'points');
  const least = Math.min(...others.map((x) => seatOf(g, x).score));
  const taken = (x: Seat) => g.s.seats.some(({ victory: v }) => v.type === 'coalition' && v.with === x);
  return others.filter((x) => seatOf(g, x).score === least && !taken(x));
}

/** Carry out a choice from `dominanceOptions`. Returns false if it isn't one. */
export function takeDominance(c: Ctx, seat: Seat, o: Option): boolean {
  if (!o.id.startsWith('dominance:') || o.subject?.type !== 'card') return false;
  const { card } = o.subject;
  if (o.card !== undefined) {
    // 3.3.4: spending comes first, but the card spent may itself become available.
    spend(c, seat, o.card, [getCard(card).suit]);
    c.emit({ type: 'cardMoved', card, from: { zone: 'available' }, to: { zone: 'hand', seat } });
    return true;
  }
  const victory: Victory =
    o.target === undefined
      ? { type: 'dominance', card, suit: getCard(card).suit }
      : { type: 'coalition', card, with: o.target };
  c.emit({ type: 'cardMoved', card, from: { zone: 'hand', seat }, to: { zone: 'play', seat } });
  c.emit({ type: 'victoryChanged', seat, victory });
  if (o.target !== undefined) {
    for (const { hooks, self } of sourcesOf(c, seat)) hooks.onCoalition?.(c, self, o.target);
  }
  return true;
}
