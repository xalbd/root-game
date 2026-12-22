import type { CardId, Item, QuestInfo, Suit } from '../core/types.ts';

/*
 * The 15 quests. Names are from https://github.com/LederCards/cards. The items are transcribed from haunt-roll-fail
 * (https://github.com/haunt-roll-fail/haunt-roll-fail, MIT License), root/faction-hero.scala. Checked against a physical copy.
 */
const quest = (suit: Suit, name: string, ...items: [Item, Item]): QuestInfo => ({
  id: `${name.toLowerCase().replaceAll(' ', '-')}-${suit}`,
  name,
  suit,
  items,
});

export const quests: QuestInfo[] = [
  quest('fox', 'Fundraising', 'tea', 'coins'),
  quest('fox', 'Errand', 'tea', 'boot'),
  quest('fox', 'Logistics Help', 'boot', 'bag'),
  quest('fox', 'Repair a Shed', 'torch', 'hammer'),
  quest('fox', 'Give a Speech', 'torch', 'tea'),
  quest('rabbit', 'Guard Duty', 'torch', 'sword'),
  quest('rabbit', 'Errand', 'tea', 'boot'),
  quest('rabbit', 'Give a Speech', 'torch', 'tea'),
  quest('rabbit', 'Fend off a Bear', 'torch', 'crossbow'),
  quest('rabbit', 'Expel Bandits', 'sword', 'sword'),
  quest('mouse', 'Expel Bandits', 'sword', 'sword'),
  quest('mouse', 'Guard Duty', 'torch', 'sword'),
  quest('mouse', 'Fend off a Bear', 'torch', 'crossbow'),
  quest('mouse', 'Escort', 'boot', 'boot'),
  quest('mouse', 'Logistics Help', 'boot', 'bag'),
];

export const findQuest = (id: CardId): QuestInfo | undefined => quests.find((q) => q.id === id);
