import { getCard } from '../content/index.ts';
import type { Intent, PendingDecision } from '../core/decisions.ts';
import type { Rules } from '../core/module.ts';
import { nextInt, seedRng } from '../core/rng.ts';
import { step } from '../core/runtime.ts';
import type { GameState, Json, RngState, Seat } from '../core/types.ts';
import { rules as appRules } from '../game.ts';
import { anyParam, goesOn, likelyOption, onwards, type Pick } from './choices.ts';
import { imagine } from './imagine.ts';
import { worth } from './worth.ts';

/** Steps it may try out for one decision. Each takes about a third of a millisecond. */
const EFFORT = 500;
/** Steps after which a try is judged as it stands. */
const FAR_ENOUGH = 40;
/** What it must be worth to change something, such as a price, that leads back to the same question. */
const FIDDLING = 1.5;
/** What it must be worth to give a card for a dominance card (Law 3.3.4), which seldom comes to anything. */
const SWAPPING = 4;
/** And for one more, of which only one can be activated (Law 3.3.1). */
const SWAPPING_AGAIN = 12;
/** How many ways to fill in a count or a choice of cards are compared. */
const PARAMS = 4;

interface Try {
  intent: Intent;
  /** What it led to when much else was tried after it, and when the turn was ended soon after it. */
  sums: { busy: number; brief: number };
  times: number;
}

const tollFor = (s: GameState, seat: Seat) =>
  s.hands[seat]?.some((card) => getCard(card).kind === 'dominance') ? SWAPPING_AGAIN : SWAPPING;

/** What follows is the player's own choice, so the better way to go on counts. */
const worthSoFar = ({ sums, times }: Try) => Math.max(sums.busy, sums.brief) / times;

/**
 * What a computer player does. It tries each option several times on tables that look the same to its seat, plays on
 * without much thought until the turn is over, and takes what turned out best. It knows only what a player there knows.
 */
export function decide(
  s: GameState,
  seat: Seat,
  entropy: RngState,
  { rules = appRules, effort = EFFORT }: { rules?: Rules; effort?: number } = {},
): Intent | null {
  const d = s.pending.find((p) => p.seat === seat);
  if (!d) return null;
  let rng = seedRng(entropy);
  const pick: Pick = (bound) => {
    const [n, next] = nextInt(rng, bound);
    rng = next;
    return n;
  };
  const newSeed = (): RngState => [pick(2 ** 32), pick(2 ** 32), pick(2 ** 32), pick(2 ** 32)];

  // Chance decides for a Clockwork bot whatever its rules leave open.
  if (rules.factions[s.seats[d.as ?? seat]?.faction ?? '']?.automaton) {
    const o = d.options[pick(d.options.length)];
    const param = anyParam(o?.param, pick);
    return o ? { decisionId: d.id, optionId: o.id, ...(param === undefined ? {} : { param }) } : null;
  }

  let left = waysToAnswer(d, pick);
  let spent = 0;
  // Everything gets a try, then the better half again and again.
  while (left.length > 1 && spent < effort) {
    const table = imagine(s, seat, rules, newSeed());
    for (const t of left) {
      for (const way of ['busy', 'brief'] as const) {
        const { value, steps } = playOut(table, seat, t.intent, rules, pick, way);
        t.sums[way] += value;
        spent += steps;
      }
      t.times++;
    }
    left.sort((a, b) => worthSoFar(b) - worthSoFar(a));
    if ((left[0]?.times ?? 0) >= 2) left = left.slice(0, Math.max(2, Math.ceil(left.length / 2)));
  }
  return left[0]?.intent ?? null;
}

function waysToAnswer(d: PendingDecision, pick: Pick): Try[] {
  return onwards(d.options).flatMap((o) => {
    const params = new Map<string, Json | undefined>();
    for (let i = 0; i < (o.param ? PARAMS : 1); i++) {
      const param = anyParam(o.param, pick);
      params.set(JSON.stringify(param), param);
    }
    return [...params.values()].map((param) => ({
      intent: { decisionId: d.id, optionId: o.id, ...(param === undefined ? {} : { param }) },
      sums: { busy: 0, brief: 0 },
      times: 0,
    }));
  });
}

/** Answers like this, then plays on until this turn is over, or the seat's first if the game is being set up. */
function playOut(
  table: GameState,
  seat: Seat,
  first: Intent,
  rules: Rules,
  pick: Pick,
  way: 'busy' | 'brief',
) {
  const { number } = table.turn;
  let s = table;
  let intent = first;
  let by = seat;
  let steps = 0;
  const { kind, options } = table.pending.find((p) => p.id === first.decisionId) ?? {};
  const option = options?.find((o) => o.id === first.optionId);
  let toll = option?.action === 'takeDominance' ? tollFor(table, seat) : 0;
  for (;;) {
    const r = step(s, steps, by, intent, rules);
    steps++;
    if (!r.ok) return { value: Number.NEGATIVE_INFINITY, steps };
    s = r.state;
    const d = s.pending[0];
    if (steps === 1 && d?.kind === kind && d?.seat === seat && option && goesOn(option)) toll = FIDDLING;
    if (!d || s.turn.number !== number || steps === FAR_ENOUGH) break;
    const { habits } = rules.factions[s.seats[d.seat]?.faction ?? ''] ?? {};
    const o = likelyOption(d, pick, { isStopping: way === 'brief' && d.seat === seat, habits });
    const param = anyParam(o.param, pick);
    intent = { decisionId: d.id, optionId: o.id, ...(param === undefined ? {} : { param }) };
    by = d.seat;
  }
  return { value: worth(s, rules, seat) - toll, steps };
}
