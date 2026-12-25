import { getCard } from '../../content/index.ts';
import type { Act, BotCard } from '../../core/automaton.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { ClearingId, ItemPiece, Seat } from '../../core/types.ts';
import { battleOptions, startBattle } from '../../rules/actions.ts';
import { takeRandomCard } from '../../rules/cards.ts';
import { isAutomaton } from '../../rules/hooks.ts';
import { inClearing, removeAllEnemies } from '../../rules/pieces.ts';
import { enemyPlayersOf, handOf, isPresent, mayChange, openSlots } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { damagedItems, itemsOf } from '../vagabond/items.ts';
import { canCraft, craftForFree } from './order.ts';
import { bySetup, countAt, enemiesAt, mostFirst, pointsOf } from './targets.ts';
import { exhaustItems, usableItems } from './vagabotItems.ts';
import { hereOf, slips } from './vagabotTravel.ts';

interface Character extends BotCard {
  /** 7.3.5 */
  items: number;
  /** What the Special action does, or nothing if it would have no effect (7.5.6). */
  special?(g: Game, seat: Seat): Act[];
}
export type VagabotEvent =
  | { type: 'characterChosen'; character: string }
  | { type: 'slipped'; turn: number }
  | { type: 'slotCovered'; at: ClearingId; item: ItemPiece };

const inPlace = (g: Game, seat: Seat, act: (at: ClearingId) => Act | null): Act[] => {
  const at = hereOf(g, seat);
  const found = at === null ? null : act(at);
  return found ? [found] : [];
};

/** 7.7.1. Our ruling: what he takes is discarded for a point (2.8.1), and nobody without a hand is a target. */
const steal = (g: Game, seat: Seat): Act[] =>
  inPlace(g, seat, (at) => {
    const rich = bySetup(g, enemyPlayersOf(g, seat)).filter(
      (x) => isPresent(g, at, x) && !isAutomaton(g, x) && handOf(g, x).length > 0,
    );
    const [target] = mostFirst(
      rich,
      (x) => pointsOf(g, x),
      (x) => countAt(g, at, x),
    );
    if (target === undefined) return null;
    return {
      id: 'steal',
      action: 'steal',
      label: 'Take a random card from',
      target,
      run(c) {
        exhaustItems(c, seat);
        takeRandomCard(c, target, { zone: 'hand', seat });
      },
    };
  });
/** 7.7.2 */
function dayLabor(g: Game, seat: Seat): Act[] {
  const card = g.s.discard.findLast((x) => canCraft(g, seat, x));
  if (!card) return [];
  return [
    {
      id: 'dayLabor',
      action: 'craft',
      label: `Craft ${getCard(card).name}`,
      subject: { type: 'card', card },
      from: { at: 'discard' },
      points: 1,
      run(c) {
        exhaustItems(c, seat);
        craftForFree(c, seat, card);
      },
    },
  ];
}
/** 7.7.3 */
const hideout = (g: Game, seat: Seat): Act[] =>
  damagedItems(g, seat).length < 3
    ? []
    : slips(g, seat).map((act) => ({
        ...act,
        run(c) {
          exhaustItems(c, seat);
          act.run(c);
        },
      }));
/** 7.7.4. Our ruling: two others, since he can attack by himself. */
const instigate = (g: Game, seat: Seat): Act[] =>
  inPlace(g, seat, (at) => {
    const others = bySetup(g, enemyPlayersOf(g, seat));
    for (const attacker of others) {
      const foes = battleOptions(g, attacker, (x) => x === at, seat).map((o) => o.target);
      const target = others.find((x) => foes.includes(x));
      if (target === undefined) continue;
      return {
        id: 'instigate',
        action: 'instigate',
        label: 'Start a battle between others against',
        to: inClearing(at),
        target,
        run(c) {
          exhaustItems(c, seat);
          c.emit({ type: 'named', seat, name: 'Instigate' });
          startBattle(c, attacker, target, at, seat);
        },
      };
    }
    return null;
  });
/** 7.7.5. Our ruling: he leaves an item that is of least use to him. */
const scorch = (g: Game, seat: Seat): Act[] =>
  inPlace(g, seat, (at) => {
    if (enemiesAt(g, at, seat) < 3 || enemiesAt(g, at, seat, ['building', 'token']) === 0) return null;
    if (!mayChange(g, seat, at)) return null;
    return {
      id: 'scorch',
      action: 'scorch',
      label: 'Remove all enemy pieces here',
      to: inClearing(at),
      run(c) {
        exhaustItems(c, seat);
        c.emit({ type: 'named', seat, name: 'Scorched Earth' });
        removeAllEnemies(c, seat, [at]);
        cover(c, seat, at);
        score(c, [{ seat, points: 1, reason: 'Scorched Earth' }]);
      },
    };
  });
function cover(c: Ctx, seat: Seat, at: ClearingId) {
  const [item] = itemsOf(c, seat).toSorted(
    (a, b) => Number(b.damaged) - Number(a.damaged) || Number(b.exhausted) - Number(a.exhausted),
  );
  if (!item || openSlots(c, at) === 0) return;
  const piece = { id: item.id, item: item.item };
  c.emit({ type: 'itemMoved', item: piece, from: { zone: 'seat', seat }, to: { zone: 'box' } });
  const event = { type: 'slotCovered', at, item: piece } satisfies VagabotEvent;
  c.emit({ type: 'faction', seat, event });
}

/** Law of Rootbotics 7.7. The first three came with the first Clockwork Expansion. */
export const CHARACTERS: Record<string, Character> = {
  thief: {
    name: 'Thief',
    text: 'Steal: Take a random card from the enemy in your clearing with the most points there, then most pieces there.',
    items: 4,
    special: steal,
  },
  tinker: {
    name: 'Tinker',
    text: 'Day Labor: Search the discard pile for the top card with an available item and craft it, scoring one victory point. Start the game with one fewer item.',
    items: 3,
    special: dayLabor,
  },
  ranger: {
    name: 'Ranger',
    text: 'Hideout: If you have three or more damaged items, slip into a random adjacent forest.',
    items: 4,
    special: hideout,
  },
  vagrant: {
    name: 'Vagrant',
    text: 'Instigate: Initiate a battle in your clearing. You choose both attacker and defender, and you remove pieces for each.',
    items: 4,
    special: instigate,
  },
  scoundrel: {
    name: 'Scoundrel',
    text: 'Scorched Earth: If your clearing has three or more enemy pieces and a building or token, remove all enemy pieces there, place any item from your board on a building slot there, and score one point. Buildings cannot be placed in the covered slot.',
    items: 4,
    special: scorch,
  },
  arbiter: {
    name: 'Arbiter',
    text: 'Protector: Before rolling in battle, the defender may enlist you if you are in the battle clearing. If so, you score a point and add the number of items on your Battle Track to their maximum rolled hits.',
    items: 4,
  },
};
export const specialOf = (g: Game, seat: Seat, character: string | null): Act[] =>
  usableItems(g, seat).length === 0 ? [] : (CHARACTERS[character ?? '']?.special?.(g, seat) ?? []);
