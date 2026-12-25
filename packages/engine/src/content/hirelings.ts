import type { FactionId, HirelingId } from '../core/types.ts';

/** When a line on the card counts: the red setup line, and then the icons (Law 22.2). */
export type HirelingWhen = 'setup' | 'hired' | 'always' | 'birdsong' | 'daylight';
export interface HirelingLine {
  when: HirelingWhen;
  text: string;
}
/** One side of a hireling card. The texts are those of the official cards. */
export interface HirelingInfo {
  id: HirelingId;
  name: string;
  /** What one of its warriors, or its pawn, is called. */
  piece: string;
  lines: HirelingLine[];
}
export interface HirelingCard {
  /** That of the front, which stands for the whole card. */
  id: HirelingId;
  /** Factions that can't be played along with it (Law 19.6.5). */
  factions: FactionId[];
  front: HirelingInfo;
  /** The side marked with a D (Law 19.6.2). */
  demoted: HirelingInfo;
}

const line = (when: HirelingWhen, text: string): HirelingLine => ({ when, text });
const card = (
  factions: FactionId[],
  front: [id: string, name: string, piece: string, ...lines: HirelingLine[]],
  demoted: [id: string, name: string, piece: string, ...lines: HirelingLine[]],
): HirelingCard => {
  const side = ([id, name, piece, ...lines]: typeof front): HirelingInfo => ({ id, name, piece, lines });
  return { id: front[0], factions, front: side(front), demoted: side(demoted) };
};
const { setup, hired, always, birdsong, daylight } = {
  setup: (text: string) => line('setup', text),
  hired: (text: string) => line('hired', text),
  always: (text: string) => line('always', text),
  birdsong: (text: string) => line('birdsong', text),
  daylight: (text: string) => line('daylight', text),
};

const BAND = 'Enemies cannot move from a clearing with a Band warrior on the same turn they moved into it.';
const FARMS = 'Players cannot score any points by removing farms.';

export const HIRELINGS: HirelingCard[] = [
  card(
    ['marquise'],
    [
      'patrol',
      'Forest Patrol',
      'Patrol warrior',
      setup('Place a Patrol warrior in each clearing.'),
      always('Whenever any Patrol warriors are removed, place one of them on this card, not in the supply.'),
      daylight(
        'You may move, and then you may battle. —OR— Place all Patrol warriors from here into a clearing with any Patrol warriors.',
      ),
    ],
    [
      'physicians',
      'Feline Physicians',
      '',
      always(
        'Controller: Whenever any of your faction warriors are removed, you may spend a card matching their clearing to place those warriors in a clearing with your faction pieces, instead of your supply (like Field Hospitals).',
      ),
    ],
  ),
  card(
    ['eyrie'],
    [
      'dynasty',
      'Last Dynasty',
      'Dynasty warrior',
      setup('Place all 5 Dynasty warriors in a clearing on the map edge.'),
      daylight(
        'If no Dynasty warriors are on the map, place all 5 Dynasty warriors in any edge clearing and battle there. —OR— If they rule their clearing, move all their warriors and then battle with them if able. —OR— If they do not rule their clearing, battle there twice.',
      ),
    ],
    [
      'nobles',
      'Bluebird Nobles',
      '',
      always('Controller: You rule clearings when tied for presence (like Lords of the Forest).'),
      birdsong('Controller: Score one point for every three clearings you rule.'),
    ],
  ),
  card(
    ['alliance'],
    [
      'uprising',
      'Spring Uprising',
      'Uprising warrior',
      setup('Roll the uprising die twice and place an Uprising warrior in matching clearings.'),
      hired(
        'If no Uprising warriors are on the map, roll the uprising die and place an Uprising warrior in a matching clearing.',
      ),
      always('To battle the Uprising, the attacker must discard a card matching the battle clearing.'),
      birdsong(
        '1st: You must roll the uprising die. 2nd: You must remove an Uprising warrior and all enemy pieces from a matching clearing. —OR— You must place an Uprising warrior in a matching clearing.',
      ),
    ],
    [
      'scouts',
      'Rabbit Scouts',
      '',
      always(
        'Controller: As defender in battle, before the roll, you may spend a card matching the battle clearing to use the higher roll and make the attacker use the lower roll (like Guerrilla Warfare).',
      ),
    ],
  ),
  card(
    ['vagabond', 'vagabond-2', 'knaves'],
    [
      'exile',
      'The Exile',
      'Exile',
      setup('Put the Exile pawn in any forest and the 3 Club items on here.'),
      always(
        'Anytime on their turn, a player with faction pieces adjacent to the Exile may place an item from their Crafted Items box on this card to draw a card and score a point.',
      ),
      daylight(
        'Any number of times, you may exhaust one item here to move to an adjacent forest, and may exhaust two items here to battle in an adjacent clearing. When done, refresh all items here. In battle, you can roll hits up to the number of items here. For each hit taken, exhaust one item, or remove one if you cannot exhaust any.',
      ),
    ],
    [
      'brigand',
      'The Brigand',
      '',
      setup('Place “R” items under the ruins as if the Vagabond were in play.'),
      daylight(
        'Controller: You may take an item from a ruin in a clearing with your faction pieces. (As Lord of the Hundreds, put it in your Hoard.) If you took the last item from the ruin, remove the ruin.',
      ),
      daylight(
        'Controller: You may exhaust an item in your Crafted Items box (not Hoard) to take a random card from a player with faction pieces in a clearing with your faction pieces.',
      ),
    ],
  ),
  card(
    ['riverfolk'],
    [
      'flotilla',
      'Riverfolk Flotilla',
      'Flotilla',
      setup('Place the Flotilla pawn in a clearing on the map edge and river.'),
      always('The Flotilla cannot be battled or removed. In battle, the Flotilla can roll up to 3 hits.'),
      birdsong(
        '1st: Each player with faction pieces at the Flotilla may draw a card. 2nd: You must move the Flotilla along the river, ignoring rule. Then, the Flotilla may battle.',
      ),
    ],
    [
      'divers',
      'Otter Divers',
      '',
      always('Controller: You ignore rule when moving to or from a clearing on the river.'),
    ],
  ),
  card(
    ['cult'],
    [
      'prophets',
      'Warm Sun Prophets',
      'Prophet warrior',
      setup('Place a Prophet warrior in each clearing with a ruin.'),
      hired('If no Prophet warriors are on the map, place a Prophet warrior in any clearing.'),
      daylight(
        'Choose any player (even controller) with faction pieces in a clearing with a Prophet warrior. Force them to battle there, or force them to move as many pieces as they can from there to a clearing you choose and battle in the destination if you want. You choose the defender. —OR— Place a Prophet warrior in a clearing without one.',
      ),
    ],
    [
      'envoys',
      'Lizard Envoys',
      '',
      birdsong(
        'Controller: You may search the top five cards in the discard pile and take a card of the most common suit except an ambush. You cannot count birds as other suits, and you decide on suit ties.',
      ),
    ],
  ),
  card(
    ['duchy'],
    [
      'expedition',
      'Sunward Expedition',
      'Expedition warrior',
      setup('Place a foothold token and 3 Expedition warriors in any clearing.'),
      daylight(
        '1st: Place a foothold token and up to 3 Expedition warriors in a clearing with no foothold. If no footholds are in the supply, remove one from the map in order to place it. 2nd: You may move, and then you may battle. —OR— Place a warrior at each foothold.',
      ),
    ],
    [
      'artisans',
      'Mole Artisans',
      '',
      always(
        'Controller: Whenever you craft a card with an item, you may reveal it instead of discarding it. At end of Evening, return the cards you revealed in this way to your hand. (You may end your turn with 6+ cards.)',
      ),
    ],
  ),
  card(
    ['corvid'],
    [
      'spies',
      'Corvid Spies',
      'Spy warrior',
      setup('Place 2 Spy warriors, one each in two clearings of matching suit.'),
      daylight(
        '1st: Place 2 Spy warriors among any clearings with enemy pieces. 2nd: Battle in each clearing with any Spy warriors. —OR— In one clearing with any Spy warriors, the controller takes a random card from each enemy with faction pieces there.',
      ),
    ],
    [
      'sentries',
      'Raven Sentries',
      '',
      always(
        'Controller: In battle, you deal an extra hit if the battle clearing has buildings or tokens of your faction.',
      ),
    ],
  ),
  card(
    ['hundreds'],
    [
      'bearers',
      'Flame Bearers',
      'Bearer warrior',
      setup('Place 2 Bearer warriors among any clearings (even the same).'),
      hired('If no Bearer warriors are on the map, place 2 Bearer warriors among any clearings.'),
      birdsong(
        '1st: In each clearing with any Bearer warriors, you must remove one enemy piece per Bearer warrior there, warriors first. 2nd: You must place one Bearer warrior at a Bearer warrior or adjacent to one. If you cannot, place 2 Bearer warriors in any clearings.',
      ),
    ],
    [
      'smugglers',
      'Rat Smugglers',
      '',
      always(
        'Controller: Any number of times in Daylight, you may discard a card with an item in order to move or battle. (You do not need to be able to craft it.)',
      ),
    ],
  ),
  card(
    ['keepers'],
    [
      'vaults',
      'Vault Keepers',
      'Keeper warrior',
      setup('Place 2 Keeper warriors and a vault building in any clearing with an open building slot.'),
      hired(
        'If no Keeper pieces are on the map, place 2 Keeper warriors and a vault building in any clearing.',
      ),
      daylight(
        '1st: You may place a vault in a clearing with a vault or adjacent to one. If you cannot, place a warrior and a vault in any clearing. 2nd: You may battle in each clearing with a vault. —OR— You may place a Keeper warrior at each vault.',
      ),
    ],
    [
      'bodyguards',
      'Badger Bodyguards',
      '',
      always(
        'Controller: In battle, you ignore the first hit you take. (This does not combine with other effects that let you ignore the first hit you take.)',
      ),
    ],
  ),
  card(
    ['diaspora'],
    [
      'roamers',
      'River Roamers',
      'Roamer warrior',
      setup('Place 2 Roamer warriors and 1 lilypad in a river clearing.'),
      hired('If no lilypads are on the map, place 2 Roamer warriors and 1 lilypad in a river clearing.'),
      daylight(
        '1st: Controller: Craft using lilypads. 2nd: Battle at each lilypad. —OR— Place 2 Roamer warriors in a river clearing. Place 1 lilypad there if it doesn’t have one.',
      ),
    ],
    [
      'tinkers',
      'Frog Tinkers',
      '',
      birdsong(
        'Controller: Draw the top card of the deck and place it face up near the deck. When crafting, you may spend this card as a crafting icon of its suit. (Count a bird as a suit of your choice.) At end of Evening, discard this card.',
      ),
    ],
  ),
  card(
    ['council'],
    [
      'advocates',
      'Sunny Advocates',
      'Advocate warrior',
      setup('Place 2 Advocate warriors each in a fox, mouse, and rabbit clearing.'),
      hired('If no Advocate warriors are on the map, place 1 Advocate warrior in any clearing.'),
      daylight(
        'Choose a clearing suit. In each matching clearing with any Advocate warriors, replace 1 enemy warrior with a warrior of your faction. Then, place 1 Advocate warrior in a clearing without them at your faction pieces. If you cannot, place 1 Advocate warrior in any clearing.',
      ),
    ],
    [
      'messengers',
      'Bat Messengers',
      '',
      always(
        'Controller: When you place a building or token of your faction, you may also place 1 warrior at it.',
      ),
    ],
  ),
  card(
    [],
    [
      'band',
      'Popular Band',
      'Band warrior',
      setup('Place 2 Band warriors, each in a different clearing.'),
      hired(
        'If no Band warriors are on the map, place a Band warrior in a clearing with your faction pieces.',
      ),
      always(BAND),
      daylight(
        '1st: Choose a clearing with a Band warrior. You may force any faction warrior in each adjacent clearing to move into the chosen clearing. 2nd: You may place a Band warrior in any clearing.',
      ),
    ],
    [
      'streetband',
      'Street Band',
      'Band warrior',
      always(BAND),
      daylight('Place a Band warrior in any clearing.'),
    ],
  ),
  card(
    [],
    [
      'bandits',
      'Highway Bandits',
      'bandit',
      setup('Place 2 bandits, one each on a path without one.'),
      always(
        'When an enemy moves on a path with a bandit, they must remove one moving piece or damage one item (if Vagabond).',
      ),
      always(
        'Controller: When you move on a path with a bandit, you may place a warrior in the destination clearing.',
      ),
      daylight(
        'Place a bandit on a path without one, linked to a clearing with your faction pieces. If no bandits are in the supply, you may remove one in order to place it.',
      ),
    ],
    [
      'gangs',
      'Bandit Gangs',
      'Bandit warrior',
      hired('If no Bandit warriors are on the map, place one in a clearing with your faction pieces.'),
      always('Bandit warriors cannot be battled in clearings with their controller’s faction pieces.'),
      daylight(
        'Place a faction warrior of the controller at each Bandit warrior. —OR— Place a Bandit warrior in a clearing with a faction piece of the controller.',
      ),
    ],
  ),
  card(
    [],
    [
      'protector',
      'Furious Protector',
      'Protector',
      setup('Place the Protector pawn in any clearing.'),
      always('The Protector cannot be battled or removed. Enemies cannot place pieces in its clearing.'),
      birdsong(
        '1st: You must move the Protector, ignoring rule. 2nd: You must remove one faction warrior of each player (even you) in the Protector’s clearing. (Do not remove hirelings.)',
      ),
    ],
    [
      'stoic',
      'Stoic Protector',
      'Protector',
      hired('If the Protector pawn is not on the map, place it in a clearing with your faction pieces.'),
      always('The Protector cannot be battled or removed.'),
      always('Controller: Enemies cannot battle or remove your faction pieces at the Protector.'),
      birdsong('You must move the Protector, ignoring rule.'),
    ],
  ),
  card(
    [],
    [
      'farmers',
      'Prosperous Farmers',
      'Farmer warrior',
      setup('Place 1 farm and 1 Farmer warrior each in two clearings.'),
      hired(
        'If no farms are on the map, place 1 Farmer warrior and 1 farm in a clearing with your faction pieces.',
      ),
      always(FARMS),
      daylight(
        '1st: If you rule any farms, draw 1 card and place 1 farm in the clearing with the fewest warriors and a slot. 2nd: Battle at a farm, or place 1 warrior at each farm.',
      ),
    ],
    [
      'struggling',
      'Struggling Farmers',
      'Farmer warrior',
      hired('Remove farms and Farmer warriors from clearings that are not ruled by their former controller.'),
      always(FARMS),
      daylight(
        'You may place 1 farm and 1 Farmer warrior in a clearing you rule. If you place both, draw 1 card.',
      ),
    ],
  ),
];

const sides = new Map(HIRELINGS.flatMap(({ front, demoted }) => [front, demoted].map((x) => [x.id, x])));
export function getHireling(id: HirelingId): HirelingInfo {
  const side = sides.get(id);
  if (!side) throw new Error(`no hireling ${id}`);
  return side;
}
export function getHirelingCard(id: HirelingId): HirelingCard {
  const found = HIRELINGS.find(({ front, demoted }) => front.id === id || demoted.id === id);
  if (!found) throw new Error(`no hireling ${id}`);
  return found;
}
/** The control die (Law 22.1.2). Whoever leads counts only the gold pips. */
export const CONTROL_DIE = [
  { gold: 1, red: 1 },
  { gold: 1, red: 1 },
  { gold: 1, red: 2 },
  { gold: 2, red: 1 },
  { gold: 2, red: 1 },
  { gold: 2, red: 2 },
];
/** Spaces of the score track with a hireling marker (Law 19.6.4). */
export const HIRELING_SPACES = [4, 8, 12];
/** How many are in play (Law 19.6). */
export const HIRELING_COUNT = 3;
