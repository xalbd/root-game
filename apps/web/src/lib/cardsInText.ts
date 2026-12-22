import { allCards, type CardId, quests } from '@root/engine';
import { cardName } from './names.ts';

/** Copies of a card look the same, so any of them will do. */
const byName = new Map([...allCards(), ...quests].map((card) => [cardName(card), card.id]));
const escaped = [...byName.keys()]
  .sort((a, b) => b.length - a.length)
  .map((name) => name.replace(/[^\w ]/g, '\\$&'));
const NAMES = new RegExp(`(${escaped.join('|')})`);

/** A sentence cut where cards are named in it. */
export const cardsInText = (text: string): { text: string; card: CardId | undefined }[] =>
  text
    .split(NAMES)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, card: byName.get(part) }));
