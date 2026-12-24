import type { Battle, FrameHandler, Game, HitTarget, Hooks } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { joinBattle } from '../../rules/inBattle.ts';
import { piecesAt, warriorsAt } from '../../rules/queries.ts';
import { turnsHostile } from './hostility.ts';
import { undamagedItems } from './items.ts';
import { alliesAt } from './state.ts';

/** Who the attacker can treat as their own warriors: any ally here but the defender (Law 9.2.9.2.3). */
const helpers = (g: Game, seat: Seat, b: Pick<Battle, 'attacker' | 'defender' | 'at'>): Seat[] =>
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

const borrowed = (g: Game, seat: Seat, b: Battle): number => {
  const ally = borrowedFrom(seat, b);
  return ally === null ? 0 : warriorsAt(g, b.at, ally);
};
/** Whose warriors this seat treats as their own. */
const borrowedFrom = (seat: Seat, b: Battle): Seat | null => (b.attacker === seat ? b.ally : null);

export const battleHooks: Hooks = {
  onBattleStart(g, { seat }, b) {
    const allies = helpers(g, seat, b);
    // One who has to fight along leaves no choice (17.2.5.1).
    if (allies.length === 0 || (b.ally !== null && allies.includes(b.ally))) return [];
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
  maxRolledHits: (g, { seat }, b) => undamagedItems(g, seat, 'sword').length + borrowed(g, seat, b),
  isDefenseless: (g, { seat }) => undamagedItems(g, seat, 'sword').length === 0, // 9.2.4
  // 9.2.7 and 9.2.9.2.4, in any order. Hits beyond all of them are ignored.
  absorbs(g, { seat }, b) {
    const ally = borrowedFrom(seat, b);
    const items = undamagedItems(g, seat).map(({ id, item }): HitTarget => ({ type: 'item', id, item }));
    const warriors = ally === null ? [] : piecesAt(g, b.at, ally).filter((p) => p.kind === 'warrior');
    return [[...items, ...warriors.map((p): HitTarget => ({ type: 'piece', ...p }))]];
  },
  // 9.2.9.2.4
  onBattleEnd(_g, { seat }, b) {
    const ally = borrowedFrom(seat, b);
    if (ally === null) return [];
    const taken = Object.entries(b.sides.attacker.taken);
    const sum = (list: [string, number][]) => list.reduce((n, [, hits]) => n + hits, 0);
    const byAlly = sum(taken.filter(([key]) => key.startsWith(`${ally}:`)));
    return byAlly > sum(taken) - byAlly ? [turnsHostile(seat, ally)] : [];
  },
};
