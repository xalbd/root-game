import { type BotChoice, type CardId, type FactionId, type Level, rules } from '@root/engine';
import { botCard } from '../../lib/art.ts';

/* How a Clockwork bot can be set up (Law of Rootbotics 3.3), with the texts of its cards. */

export const LEVELS: Record<Level, string> = {
  easy: 'Easy',
  default: 'Normal',
  challenging: 'Challenging',
  nightmare: 'Nightmare',
};
export interface Chosen {
  id: string;
  name: string;
  text: string;
  /** Null for the usual difficulty, which has none. */
  card: CardId | null;
}

const botOf = (bot: FactionId) => rules.factions[bot]?.automaton;
export const levelOf = (bot: FactionId, level: Level): Chosen => ({
  id: level,
  name: LEVELS[level],
  text: level === 'default' ? 'Plays as its board says.' : (botOf(bot)?.levels[level] ?? ''),
  card: level === 'default' ? null : botCard(bot, level),
});
const listed = (bot: FactionId, cards: Record<string, { name: string; text: string }> = {}): Chosen[] =>
  Object.entries(cards).map(([id, { name, text }]) => ({ id, name, text, card: botCard(bot, id) }));
export const traitsOf = (bot: FactionId): Chosen[] => listed(bot, botOf(bot)?.traits);
export const charactersOf = (bot: FactionId): Chosen[] => listed(bot, botOf(bot)?.characters);

/** The cards beside its board: its difficulty, then its traits. */
export const cardsOf = (bot: FactionId, { level, traits }: BotChoice): Chosen[] => [
  levelOf(bot, level),
  ...traitsOf(bot).filter((x) => traits.includes(x.id)),
];
/** Those that change how it plays: the usual difficulty doesn't. */
export const changesOf = (bot: FactionId, choice: BotChoice): Chosen[] =>
  cardsOf(bot, choice).filter(({ card }) => card !== null);
