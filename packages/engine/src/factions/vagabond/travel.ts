import type { Option } from '../../core/decisions.ts';
import type { Ctx, Game, Hooks } from '../../core/module.ts';
import { clearingAt } from '../../core/module.ts';
import type { ClearingId, Json, Location, Seat } from '../../core/types.ts';
import { ruleAfter } from '../../rules/actions.ts';
import { inClearing, movePieces } from '../../rules/pieces.ts';
import {
  adjacentForests,
  adjacentTo,
  clearingsAround,
  clearingsOf,
  followersAt,
  forestsAt,
  isScorched,
  mayMove,
  pawnAt,
  warriorsAt,
  whatForbidsLeaving,
} from '../../rules/queries.ts';
import { byFerry, ferriesFor, ferryTo, isFerried } from '../../rules/terrain.ts';
import { pay, readyItems } from './items.ts';
import { alliesAt, isHostile, othersOf } from './state.ts';

const inForest = (forest: string): Location => ({ at: 'forest', forest });

function clearingsNextTo(g: Game, seat: Seat, place: Location): Location[] {
  const next = place.at === 'forest' ? clearingsAround(g, place.forest) : adjacentTo(g, place.clearing, seat);
  return next.filter((at) => !isScorched(g, at)).map(inClearing);
}
/** By the Ferry, which needs no rule here (Law 9.2.2, 25.3.5). */
const ferriedFrom = (g: Game, place: Location): Location[] =>
  place.at === 'clearing' ? ferryTo(g, place.clearing).map(inClearing) : [];
function forestsNextTo(g: Game, place: Location): Location[] {
  const next = place.at === 'forest' ? adjacentForests(g, place.forest) : forestsAt(g, place.clearing);
  return next.map(inForest);
}

/**
 * Every way to go to one of these places: alone, or with warriors of one Allied faction (Law 9.2.9.2.2). They are
 * forced, so their own faction must be allowed to make this move (1.5.5).
 */
function waysTo(
  g: Game,
  seat: Seat,
  places: Location[],
  action: string,
  label: string,
  isFerry = false,
): Option[] {
  const from = pawnAt(g, seat);
  if (!from) return [];
  return places.flatMap((to) => {
    const name = to.at === 'forest' ? to.forest : to.clearing;
    const alone: Option = {
      id: `${action}:${name}`,
      action,
      label,
      subject: { type: 'pawn', seat },
      from,
      to,
    };
    if (from.at === 'forest' || to.at === 'forest') return [alone];
    const together = alliesAt(g, seat, from.clearing)
      .filter((ally) => followersAt(g, from.clearing, ally) > 0)
      .filter((ally) =>
        isFerry
          ? ferriesFor(g, ally, from.clearing).includes(to.clearing)
          : mayMove(g, ally, from.clearing, to.clearing),
      )
      .map(
        (ally): Option => ({
          ...alone,
          id: `${alone.id}:with:${ally}`,
          label: `${label} along with`,
          target: ally,
          param: { type: 'count', min: 1, max: followersAt(g, from.clearing, ally) },
          ...ruleAfter(g, ally, from.clearing, to.clearing),
        }),
      );
    return isFerry ? [alone, ...together].map(byFerry) : [alone, ...together];
  });
}

/** Carry out a choice from `waysTo`. */
function go(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  const from = pawnAt(c, seat);
  const to = o.to;
  if (!from || (to?.at !== 'clearing' && to?.at !== 'forest')) throw new Error(`${o.id} is not a move`);
  const along =
    o.target === undefined ? [] : [{ seat: o.target, kind: 'warrior' as const, count: Number(param) }];
  movePieces(c, {
    actor: seat,
    from,
    to,
    pieces: [{ seat, kind: 'pawn', count: 1 }, ...along],
    ...isFerried(o),
  });
}

/** Law 9.4.2. Free, into hostile clearings too. */
export function slipOptions(g: Game, seat: Seat): Option[] {
  const pawn = pawnAt(g, seat);
  if (!pawn) return [];
  const isHeld = pawn.at === 'clearing' && whatForbidsLeaving(g, seat, pawn.clearing);
  return [
    ...waysTo(g, seat, [...clearingsNextTo(g, seat, pawn), ...forestsNextTo(g, pawn)], 'slip', 'Slip'),
    ...(isHeld ? [] : waysTo(g, seat, ferriedFrom(g, pawn), 'slip', 'Slip', true)),
  ];
}
export const takeSlip = go;

/** Law 26.8.2: alone, to any clearing on the map. */
export function glideOptions(g: Game, seat: Seat): Option[] {
  const from = pawnAt(g, seat);
  if (!from || (from.at === 'clearing' && whatForbidsLeaving(g, seat, from.clearing))) return [];
  return clearingsOf(g)
    .filter((at) => !isScorched(g, at) && !(from.at === 'clearing' && from.clearing === at))
    .map((at) => ({
      id: `glide:${at}`,
      action: 'glide',
      label: 'Glide',
      subject: { type: 'pawn', seat },
      from,
      to: inClearing(at),
    }));
}

/** Law 9.2.9.3.2. */
export const extraBoots = (g: Game, seat: Seat, to: ClearingId): number =>
  othersOf(g, seat).some((x) => isHostile(g, seat, x) && warriorsAt(g, to, x) > 0) ? 1 : 0;

/** Any move but a Slip. The boot that the Move action itself takes (9.5.1) isn't counted here. */
export const ownMoves: NonNullable<Hooks['ownMoves']> = {
  options(g, { seat }, from) {
    const pawn = pawnAt(g, seat);
    if (!pawn || (from && (pawn.at !== 'clearing' || !from(pawn.clearing)))) return [];
    if (pawn.at === 'clearing' && whatForbidsLeaving(g, seat, pawn.clearing)) return [];
    const boots = readyItems(g, seat, 'boot').length;
    const canPay = (to: Location) => {
      const at = clearingAt(to);
      return at !== null && extraBoots(g, seat, at) <= boots;
    };
    return [
      ...waysTo(g, seat, clearingsNextTo(g, seat, pawn).filter(canPay), 'move', 'Move'),
      ...waysTo(g, seat, ferriedFrom(g, pawn).filter(canPay), 'move', 'Move', true),
    ].map((o) =>
      o.to?.at === 'clearing' && extraBoots(g, seat, o.to.clearing) > 0
        ? { ...o, note: ['1 extra boot', o.note].filter(Boolean).join(', ') }
        : o,
    );
  },
  take(c, { seat }, o, param) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is not a move`);
    const extra = extraBoots(c, seat, o.to.clearing);
    if (extra > 0) pay(c, seat, 'boot', extra);
    go(c, seat, o, param);
  },
};
