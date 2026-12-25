import type { HirelingId } from '@root/engine';

/** What each side of a card is good for, to whoever chooses one. In our words: the card has the rule. */
const BRIEF: Record<HirelingId, string> = {
  patrol: 'A warrior in every clearing. Each turn, they may move and battle.',
  physicians: 'Spend a matching card to save warriors you lose.',
  dynasty: 'Five warriors who stay together. Each turn, they move and battle, or battle twice.',
  nobles: 'You rule when tied. Each turn, score a point for every three clearings you rule.',
  uprising:
    'Each turn, a die picks a suit. Remove all enemy pieces from one of their clearings of it, or place a warrior.',
  scouts: 'When you defend, spend a matching card to deal the higher roll.',
  exile: 'A lone fighter in the forests, with three items to move and battle.',
  brigand: 'Take items from ruins, and use crafted items to steal cards.',
  flotilla: 'Each turn, everyone at it draws a card. Then it sails along the river and may battle.',
  divers: 'You can move to and from clearings on the river without ruling them.',
  prophets: 'Each turn, make a player at a Prophet battle, or move them away.',
  envoys: 'Each turn, take a card of the most common suit from the top of the discard pile.',
  expedition: 'Each turn, a foothold with warriors. Then they move and battle, or more come.',
  artisans: 'Keep the cards with items that you craft.',
  spies: 'Each turn, place 2 Spies at enemies. Then they battle, or steal cards.',
  sentries: 'Deal an extra hit in battles where you have buildings or tokens.',
  bearers: 'Each turn, they remove enemy pieces where they are, without a battle. Then one more comes.',
  smugglers: 'Discard cards with items to move or battle.',
  vaults: 'Each turn, place a vault. Then battle at the vaults, or place a warrior at each.',
  bodyguards: 'Ignore the first hit you take in every battle.',
  roamers: 'Each turn, craft with their lilypads. Then they battle, or more come.',
  tinkers: 'Each turn, a card of the deck gives you one more suit to craft with.',
  advocates: 'Each turn, turn enemy warriors in clearings of one suit into yours.',
  messengers: 'Place a warrior along with each building or token.',
  band: 'Each turn, they draw warriors of anyone into their clearing, one from each clearing next to it.',
  streetband:
    "Each turn, place a Band warrior. Enemies who enter its clearing can't leave it in the same turn.",
  bandits: 'Enemies lose a piece on paths with bandits, and you gain a warrior there.',
  gangs: 'Each turn, place a warrior of yours at each Bandit, or place one more Bandit.',
  protector: 'Each turn, it moves and removes a warrior of every player there. Enemies place nothing there.',
  stoic: 'Each turn, it moves. Nobody can battle or remove your pieces where it stands.',
  farmers: 'Rule their farms to draw a card each turn. Then they battle, or more come.',
  struggling: 'Each turn, place a farm and a Farmer where you rule, and draw a card.',
};
export const briefOf = (id: HirelingId): string | undefined => BRIEF[id];
