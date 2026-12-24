import { isHireling } from '../../core/hirelings.ts';
import type { FrameHandler, Game, Hooks, Removal, Trigger } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { battleIn } from '../../rules/inBattle.ts';
import { isEnemy } from '../../rules/queries.ts';
import { pickedItems, pickItems, undamagedItems } from './items.ts';
import { clearingOf, isHostile, record } from './state.ts';

/** Law 9.2.9.3. */
export const turnsHostile = (seat: Seat, other: Seat): Trigger => ({
  because: other,
  kind: 'vagabond.hostile',
  step: 'turn',
  data: { seat, other },
  label: 'The Vagabond makes an enemy',
  independent: true,
});
export const hostile: FrameHandler = {
  enter(c, f) {
    const { seat, other } = f.data as { seat: Seat; other: Seat };
    c.pop();
    record(c, seat, { type: 'relationshipChanged', seat: other, status: 'hostile' });
  },
};

const DAMAGED_BY_REMOVAL = 3;
/** Law 9.2.2.1: the pawn stays, and three items are damaged instead. */
export const damage: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const items = undamagedItems(c, seat);
    const choice = pickItems(items, DAMAGED_BY_REMOVAL);
    if (!choice.param) {
      c.pop();
      const ids = pickedItems(items, DAMAGED_BY_REMOVAL, undefined);
      if (ids.length > 0) c.emit({ type: 'itemsChanged', seat, ids, damaged: true });
      return;
    }
    c.ask({
      seat,
      kind: 'vagabond.damage',
      lawRef: '9.2.2.1',
      prompt: 'All enemy pieces in your clearing were removed. Choose three items to damage.',
      options: [{ id: 'damage', action: 'damage', label: 'Damage', ...choice }],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, _o, param) {
    c.pop();
    c.emit({ type: 'itemsChanged', seat, ids: param as string[], damaged: true });
  },
};

/** Hirelings have no relationship with the Vagabond. */
const removedBy = (g: Game, seat: Seat, { pieces }: Removal) =>
  Map.groupBy(
    pieces.filter((p) => p.by === seat && p.seat !== seat && !p.forgiven && !isHireling(g.s, p.seat)),
    (p) => p.seat,
  );
const countOf = (pieces: Removal['pieces'], kind?: string) =>
  pieces.filter((p) => kind === undefined || p.kind === kind).reduce((n, p) => n + p.count, 0);

const isWiped = (g: Game, seat: Seat, { wiped }: Removal): boolean => {
  const here = clearingOf(g, seat);
  return !!wiped && here !== null && wiped.clearings.includes(here) && isEnemy(g, seat, wiped.by);
};

export const removalHooks: Hooks = {
  onRemoved(g, { seat }, removal) {
    const offended = [...removedBy(g, seat, removal)]
      // Not with whoever's hired warriors fight for the attacker (11.2.7.3.2).
      .filter(([other]) => removal.cause !== 'battle' || battleIn(g)?.ally !== other)
      .filter(([other, pieces]) => countOf(pieces, 'warrior') > 0 && !isHostile(g, seat, other))
      .map(([other]) => turnsHostile(seat, other));
    if (!isWiped(g, seat, removal)) return offended;
    return [
      ...offended,
      {
        because: seat,
        kind: 'vagabond.damage',
        step: 'choose',
        data: { seat },
        label: 'The Vagabond damages three items',
      },
    ];
  },
  /** Law 9.2.9.3.1. Points come before anybody turns hostile here, so leave out the warrior that will cause it. */
  removalPoints(g, { seat }, removal) {
    if (removal.cause !== 'battle' || g.s.turn.seat !== seat) return null;
    let points = 0;
    for (const [other, pieces] of removedBy(g, seat, removal)) {
      if (isHostile(g, seat, other)) points += countOf(pieces);
      else if (countOf(pieces, 'warrior') > 0) points += countOf(pieces) - 1;
    }
    return { points, reason: 'removing hostile pieces' };
  },
};
