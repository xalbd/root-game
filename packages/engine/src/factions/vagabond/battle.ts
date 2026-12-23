import type { Battle, FrameHandler, Game, HitTarget, Hooks } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { targetKey } from '../../rules/hits.ts';
import { joinBattle } from '../../rules/inBattle.ts';
import { warriorsAt } from '../../rules/queries.ts';
import { turnsHostile } from './hostility.ts';
import { undamagedItems } from './items.ts';
import { alliesAt } from './state.ts';

/** Who the attacker can treat as their own warriors: any ally here but the defender (Law 9.2.9.2.3). */
const helpers = (g: Game, seat: Seat, b: Battle): Seat[] =>
  b.attacker === seat ? alliesAt(g, seat, b.at).filter((x) => x !== b.defender) : [];

export const askAlly: FrameHandler = {
  enter(c, f) {
    const { seat, allies } = f.data as { seat: Seat; allies: Seat[] };
    c.ask({
      seat,
      kind: 'vagabond.ally',
      lawRef: '9.2.9.2.3',
      prompt:
        'Fight together with an ally? Their warriors add to your hits and can take hits for you. ' +
        'If they take more of them than your items, that ally turns hostile.',
      options: [
        ...allies.map((target) => ({
          id: `with:${target}`,
          action: 'ally',
          label: 'Fight together with',
          target,
        })),
        { id: 'alone', action: 'alone', label: 'Fight alone' },
      ],
      unavailable: [],
    });
  },
  answer(c, _f, _d, o) {
    c.pop();
    if (o.target !== undefined) joinBattle(c, o.target);
  },
};

/** The ally's warriors that this seat treats as their own. */
const borrowed = (g: Game, seat: Seat, b: Battle): (HitTarget & { type: 'piece' }) | null =>
  b.ally === null || b.attacker !== seat
    ? null
    : {
        type: 'piece',
        seat: b.ally,
        kind: 'warrior',
        name: 'warrior',
        count: warriorsAt(g, b.at, b.ally),
      };

export const battleHooks: Hooks = {
  onBattleStart(g, { seat }, b) {
    const allies = helpers(g, seat, b);
    if (allies.length === 0) return [];
    const data = { seat, allies };
    return [
      {
        because: seat,
        kind: 'vagabond.ally',
        step: 'ask',
        data,
        label: 'The Vagabond may fight together with an ally',
      },
    ];
  },
  mayBorrowFrom: (g, { seat }, b) => helpers(g, seat, b),
  // 9.2.6: exhausted swords count too.
  maxRolledHits: (g, { seat }, b) =>
    undamagedItems(g, seat, 'sword').length + (borrowed(g, seat, b)?.count ?? 0),
  isDefenseless: (g, { seat }) => undamagedItems(g, seat, 'sword').length === 0, // 9.2.4
  // 9.2.7 and 9.2.9.2.4, in any order. Hits beyond all of them are ignored.
  absorbs(g, { seat }, b) {
    const ally = borrowed(g, seat, b);
    const items = undamagedItems(g, seat).map(({ id, item }): HitTarget => ({ type: 'item', id, item }));
    return [ally && ally.count > 0 ? [...items, ally] : items];
  },
  // 9.2.9.2.4
  onBattleEnd(g, { seat }, b) {
    const ally = borrowed(g, seat, b);
    if (!ally) return [];
    const { taken } = b.sides.attacker;
    const byAlly = taken[targetKey(ally)] ?? 0;
    const byItems = Object.values(taken).reduce((n, hits) => n + hits, 0) - byAlly;
    return byAlly > byItems ? [turnsHostile(seat, ally.seat)] : [];
  },
};
