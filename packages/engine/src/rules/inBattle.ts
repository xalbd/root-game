import { getCard } from '../content/index.ts';
import type { BattleForecast } from '../core/decisions.ts';
import type { NamedHits } from '../core/events.ts';
import type { Battle, BattleSide, Ctx, Game, SideName } from '../core/module.ts';
import type { CardId, ClearingId, GameState, Seat } from '../core/types.ts';
import { factionOf, first, some, sourcesOf } from './hooks.ts';
import { handOf, hasPawnAt, hiredAt, matchesClearing, warriorsAt } from './queries.ts';

/** The innermost battle in progress, live: changing it changes the battle. */
export function battleIn({ s }: { s: GameState }): Battle | null {
  const f = s.stack.findLast((x) => x.kind === 'battle');
  return f ? (f.data as Battle) : null;
}

export const other = (side: SideName): SideName => (side === 'attacker' ? 'defender' : 'attacker');
/** Which side a seat fights on. An ally's warriors fight for the attacker, and those of a guard for the defender. */
export function sideOf(
  b: { attacker: Seat; defender: Seat; ally: Seat | null; guard?: Seat | undefined },
  seat: Seat,
): SideName | null {
  if (seat === b.defender || seat === b.guard) return 'defender';
  return seat === b.attacker || seat === b.ally ? 'attacker' : null;
}

/** Let the attacker treat another seat's warriors as its own for this battle (Law 9.2.9.2.3). */
export function joinBattle(c: Ctx, seat: Seat) {
  const b = battleIn(c);
  if (!b) throw new Error('there is no battle to join');
  b.ally = seat;
  c.emit({ type: 'battleJoined', seat, attacker: b.attacker, at: b.at });
}

/** Warriors that fight for a side, with those of others who fight along (Law 9.2.9.2.3, 11.2.7.3, 17.2.5). */
export function fightersFor(g: Game, b: Battle, side: SideName): number {
  const other = (side === 'attacker' ? b.ally : b.guard) ?? null;
  return warriorsAt(g, b.at, b[side]) + (other === null ? 0 : warriorsAt(g, b.at, other));
}
/** The most that a die shows. */
const HIGHEST = 3;
/** The most hits that a side's die can deal (Law 4.3.3.1). */
export const maxRolled = (g: Game, b: Battle, side: SideName): number =>
  whatStopsRolled(g, b, side) ? 0 : maxDealt(g, b, side);
/** What keeps a side from dealing any rolled hits, by name (Law 14.2.5, 17.6.1.1). */
export const whatStopsRolled = (g: Game, b: Battle, side: SideName): string | undefined =>
  b.banishes && side === 'defender'
    ? 'Banish'
    : first(g, b[side], (h, self) => h.stopsRolledHits?.(g, self, b));
const maxDealt = (g: Game, b: Battle, side: SideName): number =>
  Math.min(HIGHEST, first(g, b[side], (h, self) => h.maxRolledHits?.(g, self, b)) ?? fightersFor(g, b, side));
/** Hits that a side adds for certain (Law 4.3.5.1). */
export const certainHits = (g: Game, b: Battle, side: SideName): NamedHits[] =>
  sourcesOf(g, b[side]).flatMap(({ hooks, self }) => hooks.extraHits?.(g, self, b) ?? []);
/** Law 4.3.5.2. */
export const isDefenseless = (g: Game, b: Battle): boolean =>
  first(g, b.defender, (h, self) => h.isDefenseless?.(g, self, b)) ?? fightersFor(g, b, 'defender') === 0;
/** Law 8.2.2. */
export const highRollTaker = (g: Game, b: Battle): string | undefined =>
  first(g, b.defender, (h, self) => h.takesHighRoll?.(g, self, b));
/** What ignores the first hit that a side takes (Law 14.7.7), whether or not that has happened. */
export const firstHitIgnored = (g: Game, b: Battle, side: SideName): string | undefined =>
  first(g, b[side], (h, self) => h.ignoresFirstHit?.(g, self, b));
export const ignoresAmbush = (g: Game, b: Battle): boolean =>
  some(g, b.attacker, (h, self) => h.ignoresAmbush?.(g, self, b));

/** Law 4.3.1. */
export const isAmbushAt = (g: Game, card: CardId, at: ClearingId): boolean =>
  getCard(card).kind === 'ambush' && matchesClearing(g, card, at);

/** What a seat may use on its side of this battle, sooner or later (Law 4.3.2, 4.3.4). */
export const battleActionsOf = (g: Game, b: Battle, seat: Seat) =>
  sourcesOf(g, seat).flatMap(({ hooks: { battleAction: action }, self }) =>
    action && (!action.side || b[action.side] === seat) ? [{ action, self }] : [],
  );

export function forecastFor(
  g: Game,
  attacker: Seat,
  defender: Seat,
  at: ClearingId,
  banishes = false,
): BattleForecast {
  const b = newBattle(g, attacker, defender, at, banishes);
  const joining = joinedSeat(g, b);
  const shields = {
    attacker: firstHitIgnored(g, b, 'attacker'),
    defender: firstHitIgnored(g, b, 'defender'),
  };
  return {
    rolled: { attacker: maxRolled(g, b, 'attacker'), defender: maxRolled(g, b, 'defender') },
    extra: { attacker: certainHits(g, b, 'attacker'), defender: certainHits(g, b, 'defender') },
    defenseless: isDefenseless(g, b),
    swappedBy: highRollTaker(g, b) ?? null,
    ...((shields.attacker || shields.defender) && { shields }),
    helpers: (joining?.side === 'attacker'
      ? []
      : (first(g, attacker, (h, self) => h.mayBorrowFrom?.(g, self, b)) ?? [])
    ).map((seat) => ({
      seat,
      rolled: maxRolled(g, { ...b, ally: seat }, 'attacker'),
    })),
    ...(joining && { joins: { ...joining, count: warriorsAt(g, at, joining.seat) } }),
    ...(banishes && { banishes }),
    mayAmbush: !ignoresAmbush(g, b),
    held: handOf(g, defender).length,
    ...(factionOf(g, defender).openHand && {
      ambushes: handOf(g, defender).filter((card) => isAmbushAt(g, card, at)),
    }),
    cards: [attacker, defender].flatMap((seat) =>
      battleActionsOf(g, b, seat).flatMap(({ self: { card } }) => (card ? [{ seat, card }] : [])),
    ),
  };
}

/** Law 4.3.1.2. */
export const attackersRemain = (g: Game, b: Battle): boolean =>
  fightersFor(g, b, 'attacker') > 0 || hasPawnAt(g, b.at, b.attacker);

function sideFor(b: Battle, seat: Seat): BattleSide {
  const side = sideOf(b, seat);
  if (!side) throw new Error(`seat ${seat} is not in this battle`);
  return b.sides[side];
}
/** `name` is for the players, who see where hits come from. */
function note(side: BattleSide, count: number, name: string | undefined) {
  if (name) side.from = [...(side.from ?? []), { name, count }];
}
/** Law 4.3.5.1. */
export function addHits(b: Battle, dealtBy: Seat, count: number, name?: string) {
  const side = sideFor(b, dealtBy);
  side.extra += count;
  note(side, count, name);
}
/** Law 4.3.5.3. Ignores hits up to the number dealt. */
export function ignoreHits(b: Battle, takenBy: Seat, count: number, name?: string) {
  const side = sideFor(b, takenBy === b.defender ? b.attacker : b.defender);
  side.ignored += count;
  note(side, -count, name);
}
/** Rolled hits this seat is about to take. */
export const rolledAgainst = (b: Battle, seat: Seat): number =>
  sideFor(b, seat === b.defender ? b.attacker : b.defender).capped;
export const totalHits = ({ capped, extra, ignored }: BattleSide): number =>
  Math.max(0, capped + extra - ignored);

const noHits = (): BattleSide => ({ rolled: 0, capped: 0, extra: 0, ignored: 0, taken: {} });
type Sides = Pick<Battle, 'attacker' | 'defender' | 'at'>;
/** Law 17.2.5: someone else whose warriors must fight on a side. */
function joinedSeat(g: Game, b: Sides): { seat: Seat; side: SideName } | null {
  for (const seat of g.s.seats.keys()) {
    if (seat === b.attacker || seat === b.defender || warriorsAt(g, b.at, seat) === 0) continue;
    const side = first(g, seat, (h, self) => h.joinsBattle?.(g, self, b) ?? undefined);
    if (side) return { seat, side };
  }
  return null;
}
export const newBattle = (
  g: Game,
  attacker: Seat,
  defender: Seat,
  at: ClearingId,
  banishes = false,
): Battle => ({
  attacker,
  defender,
  at,
  ...alongside(g, { attacker, defender, at }),
  ...(banishes && { banishes }),
  dice: null,
  sides: { attacker: noHits(), defender: noHits() },
  used: [],
  passed: [],
  deferred: false,
  incoming: { attacker: 0, defender: 0 },
  chosen: {},
});
function alongside(g: Game, b: Sides): Pick<Battle, 'ally' | 'guard'> {
  const joined = joinedSeat(g, b);
  if (joined?.side === 'attacker') return { ally: joined.seat };
  const ally = hiredAt(g, b.attacker, b.at, b.defender); // 11.2.7.3
  return joined ? { ally, guard: joined.seat } : { ally };
}
