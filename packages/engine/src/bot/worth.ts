import type { Game, Rules } from '../core/module.ts';
import type { GameState, Seat } from '../core/types.ts';
import { meetsGoal } from '../rules/dominance.ts';
import { seatOf } from '../rules/hooks.ts';
import { clearingsOf, rulerOf } from '../rules/queries.ts';
import { isScoring } from '../rules/score.ts';

const WARRIOR = 0.25;
const BUILDING = 1.2;
const TOKEN = 0.5;
const RULE = 0.35;
const CARD = 0.45;
const IN_PLAY = 1.2;
const ITEM = 0.7;
const UNUSABLE = 0.35;
const BOXED = 0.8;
const PILED = 0.3;
/** For every control marker on a hireling. */
const HIRED = 0.4;
const WIN = 1000;
/** A dominance goal that is met. The others still have a round to break it, so it is for whoever is this far behind. */
const LAST_RESORT = 8;
/** For the others, this was the last chance to break it. */
const HELD_BY_ANOTHER = 45;
const OPEN_GOAL = 3;
/** Points matter more as somebody nears the end. */
const leading = (score: number) => (score > 20 ? (score - 20) * 0.5 : 0);

/** Points, or how close a dominance goal is, since that player scores no more (Law 3.3.2). */
function towardsWinning(g: Game, seat: Seat, isOwn: boolean): number {
  const { victory, score } = seatOf(g, seat);
  // Both win together (Law 9.2.8), whatever their own points say.
  if (victory.type === 'coalition') return seatOf(g, victory.with).score - 6;
  if (victory.type === 'points') return score + leading(score);
  const points = isScoring(g, seat) ? score + leading(score) : 0;
  if (!meetsGoal(g, seat)) return points + OPEN_GOAL;
  if (!isOwn) return HELD_BY_ANOTHER;
  const ahead = Math.max(...g.s.seats.filter((_, x) => x !== seat).map((x) => x.score));
  return Math.max(points + OPEN_GOAL + 1, ahead - LAST_RESORT);
}

/** What a leader scores in a turn, more or less. */
const PACE = 5;
/** A guess at how many turns everybody still has. */
function roundsLeft({ s }: Game): number {
  const most = Math.max(...s.seats.map((x) => x.score));
  return Math.min(5, Math.max(0.5, (s.setup.targetScore - most) / PACE));
}

/** How well a seat stands, in victory points. A rough guess from what lies on the table, and what the faction says about it. */
function standing(g: Game, seat: Seat, isOwn: boolean, rounds: number): number {
  const { s, rules } = g;
  const st = seatOf(g, seat);
  let sum = towardsWinning(g, seat, isOwn);
  for (const id of clearingsOf(g)) {
    const here = s.board[id];
    if (!here) continue;
    sum += WARRIOR * Math.min(here.warriors[seat] ?? 0, 6);
    sum += BUILDING * here.buildings.filter((b) => b.seat === seat).length;
    sum += TOKEN * here.tokens.filter((t) => t.seat === seat).length;
    if (rulerOf(g, id) === seat) sum += RULE;
  }
  // Cards beyond the hand limit are lost at the end of the turn (Law 2.2).
  sum += CARD * Math.min(s.hands[seat]?.length ?? 0, 5);
  sum += IN_PLAY * st.play.length + BOXED * st.boxed;
  for (const item of st.items) sum += item.damaged ? ITEM - UNUSABLE : ITEM;
  for (const h of s.hirelings ?? []) if (h.controller === seat) sum += HIRED * h.left;
  const { piles = {}, prospects } = rules.factions[st.faction] ?? {};
  sum += prospects?.(g, seat, rounds) ?? 0;
  for (const [name, cards] of Object.entries(st.piles)) {
    // An open pile is a duty as often as a treasure. One that its owner alone sees is a stock.
    if (piles[name] === 'owner') sum += PILED * Math.min(cards.length, 5);
  }
  return sum;
}

/** What a position is worth to a seat: how it stands, compared with the others and above all with the best of them. */
export function worth(s: GameState, rules: Rules, seat: Seat): number {
  if (s.winners.length > 0) return s.winners.includes(seat) ? WIN : -WIN;
  const g = { s, rules };
  const rounds = roundsLeft(g);
  const others = [...s.seats.keys()].filter((x) => x !== seat).map((x) => standing(g, x, false, rounds));
  const average = others.reduce((a, b) => a + b, 0) / others.length;
  return standing(g, seat, true, rounds) - 0.3 * Math.max(...others) - 0.3 * average;
}
