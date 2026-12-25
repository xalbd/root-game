import type { Option, RuleChange } from '../core/decisions.ts';
import { decider } from '../core/hirelings.ts';
import { type Ctx, clearingAt, type Game } from '../core/module.ts';
import type { ClearingId, Json, Location, Seat } from '../core/types.ts';
import { banishable } from './hits.ts';
import { factionOf, first } from './hooks.ts';
import { forecastFor, newBattle } from './inBattle.ts';
import { inClearing, movePieces } from './pieces.ts';
import {
  clearingsFor,
  clearingsOf,
  enemiesOf,
  handOf,
  hasPawnAt,
  hiredAt,
  isBattleable,
  matchesClearing,
  mayMove,
  rulerOf,
  stepsFrom,
  warriorsAt,
} from './queries.ts';

import { byFerry, ferriesFor, isFerried } from './terrain.ts';

/*
 * Moving and battling, as options for any menu and as what happens when one is chosen. Pass `from` or `where` to
 * limit them to some clearings.
 */

/** Law 4.2. */
export function moveOptions(g: Game, seat: Seat, from?: (at: ClearingId) => boolean): Option[] {
  return first(g, seat, (h, self) => h.ownMoves?.options(g, self, from)) ?? plainMoves(g, seat, from);
}
/** A move to each clearing that this seat may go to from here, on foot or with the Ferry (Law 4.2, 25.3.5). */
export const everyWay = (
  g: Game,
  seat: Seat,
  from: ClearingId,
  move: (to: ClearingId) => Option,
): Option[] => [
  ...stepsFrom(g, from, seat)
    .filter((to) => mayMove(g, seat, from, to))
    .map(move),
  ...ferriesFor(g, seat, from).map((to) => byFerry(move(to))),
];
/** For any number of warriors, and nothing else. */
export function plainMoves(g: Game, seat: Seat, from?: (at: ClearingId) => boolean): Option[] {
  return clearingsFor(g, seat)
    .filter((at) => warriorsAt(g, at, seat) > 0 && (!from || from(at)))
    .flatMap((origin) =>
      everyWay(g, seat, origin, (to) => ({
        id: `move:${origin}:${to}`,
        action: 'move',
        label: 'Move',
        subject: { type: 'warrior', seat },
        from: inClearing(origin),
        to: inClearing(to),
        param: { type: 'count', min: 1, max: warriorsAt(g, origin, seat) },
        ...ruleAfter(g, seat, origin, to),
      })),
    );
}

/**
 * What moving any number of this seat's warriors, up to `most`, does to who rules. A forest has no ruler, so only the
 * other end counts.
 */
export function ruleAfter(
  g: Game,
  seat: Seat,
  from: ClearingId | Location,
  to: ClearingId | Location,
  most = typeof from === 'string' ? warriorsAt(g, from, seat) : 0,
): Pick<Option, 'rule'> {
  const changes = (place: ClearingId | Location, sign: 1 | -1): RuleChange[] => {
    const at = typeof place === 'string' ? place : clearingAt(place);
    if (at === null) return [];
    const found: RuleChange[] = [];
    let before = rulerOf(g, at);
    for (let n = 1; n <= most; n++) {
      const ruler = rulerOf(g, at, { seat, count: sign * n });
      if (ruler !== before) found.push({ at, from: n, ruler });
      before = ruler;
    }
    return found;
  };
  const rule = [...changes(from, -1), ...changes(to, 1)];
  return rule.length > 0 ? { rule } : {};
}

/** Carry out a choice from `moveOptions`. */
export function takeMove(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  const own = first(c, seat, (h, self) => h.ownMoves && { take: h.ownMoves.take, self });
  if (own) return own.take(c, own.self, o, param);
  if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing') throw new Error(`${o.id} is not a move`);
  movePieces(c, {
    actor: seat,
    from: o.from,
    to: o.to,
    pieces: [{ seat, kind: 'warrior', count: Number(param) }],
    ...isFerried(o),
  });
}

/**
 * Whether whoever attacks can spend what that takes (Law 22.2). If somebody else chooses the battle, they only know
 * that there are cards. Null if being asked may tell nobody anything.
 */
function canPay(g: Game, attacker: Seat, target: Seat, at: ClearingId, chooser: Seat | null): boolean {
  if (!factionOf(g, target).hooks?.tollToBattle) return true;
  const payer = decider(g.s, attacker);
  const hand = handOf(g, payer);
  return chooser !== null && payer === decider(g.s, chooser)
    ? hand.some((card) => matchesClearing(g, card, at))
    : hand.length > 0;
}

/** Law 4.3: anyone you share a clearing with, whether they have warriors, only buildings, or a pawn there. */
export function battleOptions(
  g: Game,
  seat: Seat,
  where?: (at: ClearingId) => boolean,
  chooser: Seat | null = seat,
  /** Where it can battle without being there. */
  from: ClearingId[] = [],
): Option[] {
  return clearingsOf(g)
    .filter((at) => !where || where(at))
    .flatMap((at) =>
      enemiesOf(g, seat)
        .filter((target) => isBattleable(g, at, target) && canPay(g, seat, target, at, chooser))
        .filter(
          (target) =>
            from.includes(at) ||
            warriorsAt(g, at, seat) > 0 ||
            hasPawnAt(g, at, seat) ||
            hiredAt(g, seat, at, target) !== null,
        )
        .map((target) => ({
          id: `battle:${at}:${target}`,
          action: 'battle',
          label: 'Battle',
          to: inClearing(at),
          target,
          battle: {
            ...forecastFor(g, seat, target, at),
            ...(chooser !== null && chooser !== seat && { attacker: seat }),
          },
        })),
    );
}

/** Carry out a choice from `battleOptions`. */
export function takeBattle(c: Ctx, seat: Seat, o: Option) {
  if (o.to?.at !== 'clearing' || o.target === undefined) throw new Error(`${o.id} is not a battle`);
  startBattle(c, seat, o.target, o.to.clearing);
}

/** Law 17.6.1.1: a battle that sends the defender's warriors away, wherever there are any to send. */
export const banishOptions = (g: Game, seat: Seat, where: (at: ClearingId) => boolean): Option[] =>
  battleOptions(g, seat, where).flatMap((o) =>
    o.to?.at === 'clearing' &&
    o.target !== undefined &&
    banishable(g, { at: o.to.clearing, defender: o.target }).length > 0
      ? [
          {
            ...o,
            id: `banish:${o.to.clearing}:${o.target}`,
            action: 'banish',
            label: 'Banish',
            battle: forecastFor(g, seat, o.target, o.to.clearing, true),
          },
        ]
      : [],
  );
export function takeBanish(c: Ctx, seat: Seat, o: Option) {
  if (o.to?.at !== 'clearing' || o.target === undefined) throw new Error(`${o.id} is not a battle`);
  c.push('battle', 'start', newBattle(c, seat, o.target, o.to.clearing, true));
}

/** Whoever attacks and defends makes all decisions in the battle, whoever's turn it is (Law 1.5.5.1). */
export function startBattle(c: Ctx, attacker: Seat, defender: Seat, at: ClearingId, instigator?: Seat) {
  const b = newBattle(c, attacker, defender, at);
  c.push('battle', 'start', { ...b, ...(instigator !== undefined && { instigator }) });
}
