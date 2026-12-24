import type { Option } from '../../core/decisions.ts';
import type { Battle, FrameHandler, Game, Hooks } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inClearing, payPieces, placePieces } from '../../rules/pieces.ts';
import { adjacentTo, canPlace, craftedItems, doesRule, inSupply } from '../../rules/queries.ts';
import { MOB, MOODS, type Mood } from './board.ts';
import { gain } from './hoard.ts';
import { hasMob, hasMood, ownOf, say, warlordAt } from './state.ts';

type Loot = { seat: Seat; from: Seat; at: ClearingId };

/** Law 14.2.5. */
export const loot: FrameHandler = {
  enter(c, f) {
    const { seat, from, at } = f.data as Loot;
    const items = craftedItems(c, from);
    if (f.step === 'declare') {
      return c.ask({
        seat,
        kind: 'hundreds.loot',
        lawRef: '14.2.5',
        prompt:
          'Loot the defender? Then your die deals no hits, and if you rule the clearing after the battle, you take one of their crafted items.',
        options: [
          { id: 'loot', action: 'loot', label: 'Loot', target: from },
          { id: 'fight', action: 'fight', label: 'Just fight' },
        ],
        unavailable: [],
      });
    }
    if (ownOf(c, seat).looting !== null) say(c, seat, { type: 'looting', from: null });
    if (items.length === 0 || !doesRule(c, seat, at)) return c.pop();
    c.ask({
      seat,
      kind: 'hundreds.spoils',
      lawRef: '14.2.5',
      prompt: 'You rule the clearing. Take one of their crafted items.',
      options: items.map(
        ({ id, item }): Option => ({
          id: `take:${id}`,
          action: 'takeItem',
          label: `Take the ${item}`,
          subject: { type: 'item', id, item },
          from: { at: 'items', seat: from },
          to: { at: 'items', seat },
        }),
      ),
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    const { from } = f.data as Loot;
    c.pop();
    if (o.action === 'loot') return say(c, seat, { type: 'looting', from });
    if (o.action === 'fight') return;
    if (o.subject?.type !== 'item') throw new Error(`${o.id} is no item`);
    c.emit({ type: 'named', seat, name: 'Looters' });
    gain(c, seat, o.subject, { zone: 'seat', seat: from });
  },
};

/** Moods only matter where the warlord is (Law 14.7). */
const hasMoodThere = (g: Game, seat: Seat, b: Battle, mood: Mood): boolean =>
  hasMood(g, seat, mood) && warlordAt(g, seat) === b.at;
const isLooting = (g: Game, seat: Seat, b: Battle): boolean =>
  b.attacker === seat && ownOf(g, seat).looting !== null;

export const battleHooks: Hooks = {
  onBattleStart(g, { seat }, b) {
    if (b.attacker !== seat || craftedItems(g, b.defender).length === 0) return [];
    const data = { seat, from: b.defender, at: b.at } satisfies Loot;
    return [{ because: seat, kind: 'hundreds.loot', step: 'declare', data, label: 'Looters' }];
  },
  maxRolledHits: (g, { seat }, b) => (isLooting(g, seat, b) ? 0 : undefined),
  onBattleEnd(g, { seat }, b) {
    if (!isLooting(g, seat, b)) return [];
    const data = { seat, from: b.defender, at: b.at } satisfies Loot;
    return [{ because: seat, kind: 'hundreds.loot', step: 'spoils', data, label: 'Looters' }];
  },
  // 14.7.8
  extraHits: (g, { seat }, b) =>
    b.attacker === seat && hasMoodThere(g, seat, b, 'wrathful')
      ? { name: MOODS.wrathful.name, count: 1 }
      : null,
  // 14.7.7
  ignoresFirstHit: (g, { seat }, b) =>
    hasMoodThere(g, seat, b, 'stubborn') ? MOODS.stubborn.name : undefined,
  // 14.7.1, one mob at a time
  battleAction: {
    when: 'beforeRoll',
    repeats: true,
    options(g, { seat }, b) {
      if (!hasMoodThere(g, seat, b, 'bitter')) return [];
      if (inSupply(g, seat, 'warrior') === 0 || !canPlace(g, seat, 'warrior', b.at)) return [];
      return [b.at, ...adjacentTo(g, b.at, seat)]
        .filter((at) => hasMob(g, seat, at))
        .map((at) => ({
          id: at,
          action: 'use',
          label: 'Replace a mob with a warrior in the battle',
          subject: { type: 'piece', seat, kind: 'token', name: MOB },
          from: inClearing(at),
          to: inClearing(b.at),
        }));
    },
    use(c, { seat }, b, o) {
      if (o.from?.at !== 'clearing') throw new Error(`${o.id} is no mob`);
      payPieces(c, [{ seat, kind: 'token', name: MOB, count: 1, at: o.from.clearing }]);
      placePieces(c, seat, 'warrior', b.at);
    },
  },
};
