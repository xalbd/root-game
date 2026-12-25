import type { ParamKeys, Subject } from '../core/decisions.ts';
import type { RemovedGroup } from '../core/events.ts';
import type { Battle, Ctx, Game, HitTarget, SideName } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { factionOf, first, isAutomaton } from './hooks.ts';
import { other } from './inBattle.ts';
import { followersAt, isSheltered, piecesAt, removableAt, warriorsAt } from './queries.ts';

/** How `Battle.sides.taken` and an allocation of hits name what takes them. */
export const targetKey = (t: HitTarget): string =>
  t.type === 'item' ? `item:${t.id}` : `${t.seat}:${t.kind}:${t.name}`;
const sizeOf = (t: HitTarget) => (t.type === 'item' ? 1 : t.count * (t.each ?? 1));
const subjectOf = (t: HitTarget): Subject => {
  if (t.type === 'item') return { type: 'item', id: t.id, item: t.item };
  return t.kind === 'warrior' && t.name === 'warrior'
    ? { type: 'warrior', seat: t.seat }
    : { type: 'piece', seat: t.seat, kind: t.kind, name: t.name };
};

/** Law 4.3.6: all warriors before any building or token, unless a faction takes hits in its own way (9.2.7). */
export function absorbers(g: Game, b: Battle, side: SideName): HitTarget[][] {
  const seat = b[side];
  if (b.banishes && side === 'defender') return banishable(g, b);
  const own = first(g, seat, (h, self) => h.absorbs?.(g, self, b));
  if (own) return own;
  // Whatever protects them from being removed does so in battle too.
  const here = isSheltered(g, b.at, seat) ? [] : piecesAt(g, b.at, seat);
  const each = first(g, seat, (h, self) => h.hitsPerBuilding?.(g, self));
  const pieces = here.map(
    (p): HitTarget => ({ type: 'piece', ...p, ...(p.kind === 'building' && each && { each }) }),
  );
  const isWarrior = (t: HitTarget) => t.type === 'piece' && t.kind === 'warrior';
  const warriors = pieces.filter(isWarrior);
  const names = here.flatMap((p) =>
    p.kind === 'warrior' ? Array.from({ length: p.count }, () => p.name) : [],
  );
  const { ally } = b;
  // Those that can't be removed there leave the hits to the attacker's own.
  const hired =
    side === 'attacker' && ally !== null && !isSheltered(g, b.at, ally) ? warriorsAt(g, b.at, ally) : 0;
  return [
    ...(hired > 0 ? splitHits(names, seat, hired, ally as Seat) : inTurn(g, seat, warriors)),
    ...(side === 'defender' && b.guards ? [guards(g, b, b.guards)] : []),
    // Rootbotics 1.2.1: a bot loses its tokens before its buildings.
    ...(isAutomaton(g, seat) ? ['token', 'building'] : [null]).map((kind) =>
      pieces.filter((t) => !isWarrior(t) && (kind === null || (t.type === 'piece' && t.kind === kind))),
    ),
  ];
}
const plainWarriors = (g: Game, at: ClearingId, seat: Seat): HitTarget[] => {
  const count = followersAt(g, at, seat);
  return count > 0 ? [{ type: 'piece', seat, kind: 'warrior', name: 'warrior', count }] : [];
};
/** Law 17.2.5. Among several, the defender chooses (16.2.2.1.2). */
const guards = (g: Game, b: Battle, seats: Seat[]) => seats.flatMap((seat) => plainWarriors(g, b.at, seat));
/** Law 18.2.5: those with names may only fall once no others are left. */
function inTurn(g: Game, seat: Seat, warriors: HitTarget[]): HitTarget[][] {
  const { champions } = factionOf(g, seat);
  const isNamed = (t: HitTarget) =>
    !!champions?.fallLast && t.type === 'piece' && champions.names.includes(t.name);
  return [warriors.filter((t) => !isNamed(t)), warriors.filter(isNamed)].filter((group) => group.length > 0);
}
/** Law 17.6.1.1: no buildings, no tokens, no warlord and no Vagabond. */
export function banishable(g: Game, b: Pick<Battle, 'at' | 'defender'>): HitTarget[][] {
  const warriors = removableAt(g, b.at, b.defender).filter((p) => p.kind === 'warrior');
  return inTurn(
    g,
    b.defender,
    warriors.map((p): HitTarget => ({ type: 'piece', ...p })),
  );
}

/** Law 11.2.7.3.1: own and hired warriors take turns, and an own one is first. One with a name is the last of them. */
function splitHits(own: string[], seat: Seat, hired: number, from: Seat): HitTarget[][] {
  const one = (whose: Seat, name: string): HitTarget[] => [
    { type: 'piece', seat: whose, kind: 'warrior', name, count: 1 },
  ];
  return Array.from({ length: Math.max(own.length, hired) }, (_, i) => [
    ...own.slice(i, i + 1).map((name) => one(seat, name)),
    ...(i < hired ? [one(from, 'warrior')] : []),
  ]).flat();
}

/** Hits taken for certain, and the choice that is left, if there is one. Hits with nothing to take them are lost. */
export function assign(groups: HitTarget[][], hits: number) {
  const fixed: Record<string, number> = {};
  let left = hits;
  for (const group of groups) {
    const size = group.reduce((n, t) => n + sizeOf(t), 0);
    const [only] = group;
    if (left >= size) {
      for (const t of group) fixed[targetKey(t)] = (fixed[targetKey(t)] ?? 0) + sizeOf(t);
      left -= size;
    } else if (left > 0 && only && group.length === 1) {
      fixed[targetKey(only)] = left;
      left = 0;
    } else if (left > 0) {
      const keys: ParamKeys = {};
      const max: Record<string, number> = {};
      for (const t of group) {
        keys[targetKey(t)] = subjectOf(t);
        max[targetKey(t)] = sizeOf(t);
      }
      return { fixed, choice: { type: 'allocate' as const, total: left, max, keys } };
    } else break;
  }
  return { fixed, choice: null };
}

/** Rootbotics 1.2.1: chance decides for a bot, one piece after another. */
export function assignAtRandom(c: Ctx, groups: HitTarget[][], hits: number): Record<string, number> {
  const { fixed, choice } = assign(groups, hits);
  if (!choice) return fixed;
  const each = new Map(
    groups.flat().map((t) => [targetKey(t), t.type === 'piece' ? (t.each ?? 1) : 1] as const),
  );
  const pieces = Object.entries(choice.max).flatMap(([key, most]) =>
    Array.from({ length: most / (each.get(key) ?? 1) }, () => key),
  );
  let left = choice.total;
  for (const key of c.shuffle(pieces)) {
    const n = Math.min(left, each.get(key) ?? 1);
    if (n > 0) fixed[key] = (fixed[key] ?? 0) + n;
    left -= n;
  }
  return fixed;
}

/** Turn an assignment into what happens on the table. */
export function losses(g: Game, b: Battle, side: SideName, taken: Record<string, number>) {
  const pieces: RemovedGroup[] = [];
  const items: string[] = [];
  // The same warriors can be in several groups.
  const targets = new Map(absorbers(g, b, side).flatMap((group) => group.map((t) => [targetKey(t), t])));
  for (const t of targets.values()) {
    const hits = taken[targetKey(t)] ?? 0;
    const count = t.type === 'piece' ? Math.floor(hits / (t.each ?? 1)) : hits;
    if (count === 0) continue;
    if (t.type === 'item') items.push(t.id);
    else {
      const by = t.kind === 'warrior' ? b[other(side)] : (b.instigator ?? b[other(side)]); // 26.4.2
      pieces.push({ seat: t.seat, kind: t.kind, name: t.name, count, at: b.at, by });
    }
  }
  return { pieces, items };
}
