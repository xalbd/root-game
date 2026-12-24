import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game, Hooks, Trigger } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { factionOf, first } from '../../rules/hooks.ts';
import { inClearing } from '../../rules/pieces.ts';
import { isEnemy, piecesAt } from '../../rules/queries.ts';
import { CLOSED, GOVERNING, governingOf, hasAssembly, isGoverning } from './board.ts';
import { say, turn } from './state.ts';

/** Law 17.2.3. */
export const forbidsChanges: NonNullable<Hooks['forbidsChanges']> = (g, { seat }, who, at) =>
  isGoverning(g, seat, at) && isEnemy(g, seat, who)
    ? { name: "The Council's governing assembly", lawRef: '17.2.3' }
    : null;

/** Law 17.2.5. */
export const joinsBattle: NonNullable<Hooks['joinsBattle']> = (g, { seat }, b) => {
  if (!hasAssembly(g, seat, b.at) || !isEnemy(g, seat, b.attacker) || !isEnemy(g, seat, b.defender))
    return null;
  // 17.2.5.1
  const allies = first(g, b.attacker, (h, self) => h.mayBorrowFrom?.(g, self, b)) ?? [];
  if (allies.includes(seat)) return 'attacker';
  // Only the Vagabond has a pawn.
  const isPawn = Object.values(factionOf(g, b.defender).pieces).some((p) => p.kind === 'pawn');
  return isPawn ? null : 'defender';
};

/** Law 17.2.4. */
const pleas = (seat: Seat, places: ClearingId[]): Option[] =>
  places.map((at) => ({
    id: `entreat:${seat}:${at}`,
    action: 'entreat',
    label: 'Entreat the Council',
    subject: { type: 'piece', seat, kind: 'token', name: GOVERNING },
    to: inClearing(at),
  }));
export const forOthers: NonNullable<Hooks['forOthers']> = {
  options: (g, { seat }, who) => ({
    options: isEnemy(g, seat, who) ? pleas(seat, governingOf(g, seat)) : [],
    unavailable: [],
  }),
  take(c, { seat }, by, o) {
    if (!o.id.startsWith(`entreat:${seat}:`) || o.to?.at !== 'clearing') return false;
    entreat(c, seat, by, o.to.clearing);
    return true;
  },
};
function entreat(c: Ctx, seat: Seat, by: Seat, at: ClearingId) {
  say(c, seat, { type: 'entreated', by, at });
  turn(c, seat, at, CLOSED, by);
  c.push('council.entreated', 'ask', { seat, at });
}

/** Governing assemblies where a seat has something that its turn may need, perhaps before its first menu. */
const inTheWay = (g: Game, seat: Seat, who: Seat): ClearingId[] =>
  governingOf(g, seat).filter((at) => piecesAt(g, at, who).some((p) => p.kind !== 'warrior'));

type Plea = { seat: Seat; by: Seat };
/** Law 17.2.4 holds for the whole turn, and some of it happens without a menu, such as placing wood. */
export function opensPleas(g: Game, seat: Seat, by: Seat): Trigger[] {
  if (seat === by || !isEnemy(g, seat, by) || inTheWay(g, seat, by).length === 0) return [];
  const data: Plea = { seat, by };
  return [{ because: by, kind: 'council.plea', step: 'ask', data, label: 'Entreat the Council' }];
}
export const plea: FrameHandler = {
  enter(c, f) {
    const { seat, by } = f.data as Plea;
    const places = inTheWay(c, seat, by);
    if (places.length === 0) return c.pop();
    c.ask({
      seat: by,
      kind: 'council.plea',
      lawRef: '17.2.4',
      prompt:
        "Entreat the Council? You can't craft with, place, remove or flip your pieces where they govern.",
      options: [...pleas(seat, places), { id: 'continue', action: 'continue', label: 'Not now' }],
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    const { seat, by } = f.data as Plea;
    if (o.to?.at !== 'clearing') return c.pop();
    entreat(c, seat, by, o.to.clearing);
  },
};
