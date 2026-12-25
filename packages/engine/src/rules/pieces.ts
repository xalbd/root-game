import type { RemovalCause, RemovedGroup } from '../core/events.ts';
import { returnKey } from '../core/evolve.ts';
import type { Ctx, Game, Hooks, Movement, Removal, Self, Trigger } from '../core/module.ts';
import type { ClearingId, Location, PieceGroup, Seat } from '../core/types.ts';
import { allSources, factionOf, isAutomaton, partiesOf, seatsFromCurrent, sourcesOf } from './hooks.ts';
import { battleIn } from './inBattle.ts';
import {
  canPlace,
  inSupply,
  isEnemy,
  isHiredBy,
  mapOf,
  mayChange,
  openSlots,
  pieceKind,
  removableAt,
} from './queries.ts';
import { score } from './score.ts';
import { takeFerry } from './terrain.ts';
import { runTriggers } from './triggers.ts';

/**
 * Place pieces from the supply, as many as possible (Law 1.5.4). Returns how many were placed. When a player may
 * only choose this if it can be done in full, check `canPlace` and `inSupply` first.
 */
export function placePieces(c: Ctx, seat: Seat, name: string, at: ClearingId, count = 1): number {
  const kind = pieceKind(c, seat, name);
  if (!canPlace(c, seat, name, at) || isTripped(c, seat, at)) return 0;
  const slots = kind === 'building' ? openSlots(c, at) : Infinity;
  const n = Math.min(count, inSupply(c, seat, name), slots);
  if (n <= 0) return 0;
  const placed = { seat, kind, name, at, count: n };
  c.emit({ type: 'piecesPlaced', ...placed });
  react(c, 'turn', (h, self) => h.onPlaced?.(c, self, placed));
  return n;
}

/**
 * Remove pieces as one batch: all of them first, then points (Law 3.2.1), then whatever they set off (1.5.4).
 * What was set off runs after the current step, so go on in a new step if you depend on it.
 */
export function removePieces(
  c: Ctx,
  cause: RemovalCause,
  pieces: RemovedGroup[],
  wiped?: Removal['wiped'],
): void {
  const removed = pieces.filter((p) => p.count > 0);
  const { treetop } = c.s;
  const place = mapOf(c).landmarks?.find((x) => x.id === 'treetop')?.at;
  const hit = removed.find(
    (p) => p.at === place && p.kind === 'building' && p.seat === treetop?.seat && p.name === treetop.name,
  );
  const fromTreetop = hit && isEnemy(c, hit.by, hit.seat) ? { fromTreetop: hit.by } : {};
  const id = c.s.nextFrameId;
  if (removed.length > 0) c.emit({ type: 'piecesRemoved', cause, pieces: removed, ...fromTreetop });
  const removal: Removal = { cause, pieces: removed, ...(wiped ? { wiped } : {}), id, ...fromTreetop };
  const paid = {
    ...removal,
    pieces: removed.filter((p) => {
      const { isWorthless, scoresNothing } = factionOf(c, p.seat).hooks ?? {};
      const free = scoresNothing?.(c, { seat: p.seat, card: null }) ?? [];
      return p.kind === 'warrior' || !(isWorthless || free.includes(p.name));
    }),
  };
  score(c, [...basePoints(c, paid), ...extraPoints(c, paid)]);
  for (const { hooks, self } of allSources(c)) {
    const last = hooks.afterRemoved?.(c, self, removal);
    if (last) c.push(last.kind, last.step, last.data); // Below what follows, so it runs after that.
  }
  react(c, cause === 'battle' ? 'battle' : 'turn', (h, self) => h.onRemoved?.(c, self, removal));
}

/** Whether something else has already brought a seat's warriors of this removal back onto the map. */
export const areBack = (g: Game, seat: Seat, removal: number): boolean =>
  g.s.turn.used.includes(returnKey(seat, removal));

/** Favor cards and revolts. A warlord stays (14.2.2), and so does a pawn, but its owner finds the clearing in `wiped` (Law 9.2.2.1). */
export function removeAllEnemies(c: Ctx, by: Seat, everywhere: ClearingId[]) {
  const clearings = everywhere.filter((at) => mayChange(c, by, at)); // 17.2.3
  const pieces = clearings.flatMap((at) => enemyPiecesAt(c, by, at).map((p) => ({ ...p, at, by })));
  removePieces(c, 'effect', pieces, { by, clearings });
}
/** What that would remove from a clearing. */
export const enemyPiecesAt = (g: Game, by: Seat, at: ClearingId): PieceGroup[] =>
  mayChange(g, by, at)
    ? partiesOf(g)
        .filter((seat) => isEnemy(g, by, seat))
        .flatMap((seat) =>
          removableAt(g, at, seat).filter((p) => p.kind !== 'warrior' || !isHiredBy(g, seat, by)),
        ) // 11.2.7.3
    : [];

/** Pay with your own pieces, or give them up for an effect. */
export function payPieces(c: Ctx, pieces: (PieceGroup & { at: ClearingId })[]) {
  removePieces(
    c,
    'cost',
    pieces.map((p) => ({ ...p, by: p.seat })),
  );
}

/** Law 3.2.1. */
function basePoints(c: Ctx, { pieces }: Removal) {
  return seatsFromCurrent(c).map((seat) => ({
    seat,
    points: pieces
      .filter((p) => p.by === seat && p.kind !== 'warrior' && isEnemy(c, seat, p.seat))
      .reduce((n, p) => n + p.count, 0),
    reason: 'removing buildings and tokens',
  }));
}
function extraPoints(c: Ctx, removal: Removal) {
  return seatsFromCurrent(c).flatMap((seat) => [
    ...sourcesOf(c, seat).flatMap(({ hooks, self }) => {
      const extra = hooks.removalPoints?.(c, self, removal);
      return extra ? [{ seat, ...extra }] : [];
    }),
    ...allSources(c).flatMap(({ hooks, self }) => {
      const extra = self.seat === seat ? null : hooks.pointsForRemover?.(c, self, seat, removal);
      return extra ? [{ seat, ...extra }] : [];
    }),
  ]);
}

/**
 * Rootbotics 11.8.2: a bot that would place here or leave removes the snare, and that is all it does. Placing and moving
 * ask this themselves. Ask first if something else comes before that, and then don't go on.
 */
export function isTripped(c: Ctx, seat: Seat, at: ClearingId): boolean {
  if (!isAutomaton(c, seat)) return false;
  for (const { hooks, self } of allSources(c)) {
    const name = hooks.tripsBots?.(c, self, seat, at);
    if (!name) continue;
    removePieces(c, 'effect', [{ seat: self.seat, kind: 'token', name, count: 1, at, by: seat }]);
    return true;
  }
  return false;
}

/** Move pieces that are allowed to go. Whether the move is legal is for `moveOptions` to say. */
export function movePieces(c: Ctx, m: Movement) {
  if (m.from.at === 'clearing' && isTripped(c, m.actor, m.from.clearing)) return;
  const moved = { ...m, pieces: m.pieces.filter((p) => p.count > 0) };
  c.emit({ type: 'piecesMoved', ...moved });
  if (moved.ferry) takeFerry(c, moved);
  react(c, 'turn', (h, self) => h.onMoved?.(c, self, moved));
}

export const inClearing = (clearing: ClearingId): Location => ({ at: 'clearing', clearing });

function react(c: Ctx, order: 'battle' | 'turn', ask: (hooks: Hooks, self: Self) => Trigger[] | undefined) {
  const triggers = allSources(c).flatMap(({ hooks, self }) => ask(hooks, self) ?? []);
  runTriggers(c, triggers, order === 'battle' ? battleIn(c) : null);
}
