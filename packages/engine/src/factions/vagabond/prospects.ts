import { findQuest } from '../../content/quests.ts';
import type { Game } from '../../core/module.ts';
import type { Item, Seat } from '../../core/types.ts';
import type { Relationship } from './board.ts';
import { onTrack, readyItems, undamagedItems } from './items.ts';
import { DONE, OPEN, questsIn } from './quests.ts';
import { relatedTo, relationOf } from './state.ts';

/** What an undamaged item helps to score each turn. The second one of a kind is worth less, and so on. */
const ITEMS: Partial<Record<Item, number>> = {
  sword: 0.5,
  boot: 0.5,
  tea: 0.6,
  hammer: 0.4,
  torch: 0.4,
  crossbow: 0.4,
  bag: 0.2,
  coins: 0.4,
};
const EACH_MORE = 0.7;
/** An item that will be ready next turn, and the first few of them for whatever has to be done. */
const READY = 0.6;
/** What refreshes at the start of the turn, and what each tea on the track adds (Law 9.4.1). */
const REFRESHED = 3;
const PER_TEA = 2;
const PER_COINS = 0.4;
/** What has been reached there is on the score track. This is what it still leads to. */
const RELATIONS: Record<Relationship, number> = {
  indifferent: 0,
  friendly1: 0.4,
  friendly2: 0.8,
  allied: 1.5,
  hostile: -0.3,
};
/** For every point of a quest whose items are there. */
const QUEST = 0.5;

/** The Vagabond is as good as the items that aren't damaged. */
export function prospects(g: Game, seat: Seat, rounds: number): number {
  let each = 0;
  for (const [item, value] of Object.entries(ITEMS) as [Item, number][]) {
    const count = undamagedItems(g, seat, item).length;
    each += (value * (1 - EACH_MORE ** count)) / (1 - EACH_MORE);
  }
  const relations = relatedTo(g, seat).reduce((sum, x) => sum + RELATIONS[relationOf(g, seat, x).status], 0);
  const done = questsIn(g, seat, DONE).map((id) => findQuest(id)?.suit);
  const quests = questsIn(g, seat, OPEN).map((id) => {
    const quest = findQuest(id);
    if (!quest) return 0;
    const [a, b] = quest.items;
    const isReady =
      undamagedItems(g, seat, a).length >= (a === b ? 2 : 1) && undamagedItems(g, seat, b).length > 0;
    return isReady ? 1 + done.filter((suit) => suit === quest.suit).length : 0;
  });
  const ready = readyItems(g, seat).length + REFRESHED + PER_TEA * onTrack(g, seat, 'tea').length;
  const usable = Math.min(undamagedItems(g, seat).length, ready);
  return (
    READY * usable +
    PER_COINS * onTrack(g, seat, 'coins').length +
    rounds * each +
    Math.min(rounds, 2) * relations +
    QUEST * Math.max(0, ...quests)
  );
}
