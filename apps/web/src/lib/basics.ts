/** One thing to know, and where the Law of Root says so. */
export interface Rule {
  title: string;
  text: string;
  law: string;
}
/** The names of the drawings in `ui/RulePicture.tsx`. */
export type RulePictureId =
  'winning' | 'turn' | 'ruling' | 'moving' | 'battle' | 'ambush' | 'cards' | 'dominance';

/** What every faction has in common, short enough to read before a first game. The engine has the whole of it. */
export const BASICS: (Rule & { picture: RulePictureId })[] = [
  {
    title: 'Winning',
    text: 'The first player with 30 points wins at once. Every faction has its own way to score. Anyone also scores 1 point for each enemy building or token they remove, and the points on an item they craft.',
    law: '3.1',
    picture: 'winning',
  },
  {
    title: 'Your turn',
    text: 'It has three parts: Birdsong, Daylight and Evening. What you do in each is printed on your board. In the Evening you draw, and keep at most 5 cards.',
    law: '1.4.1',
    picture: 'turn',
  },
  {
    title: 'Ruling',
    text: 'You rule a clearing with more warriors and buildings there than any other player. Tokens don’t count, and in a tie usually nobody rules. A shield with a crown shows who does.',
    law: '2.5',
    picture: 'ruling',
  },
  {
    title: 'Moving',
    text: 'Take any number of your warriors along a path to the next clearing. You have to rule the clearing they leave or the one they enter.',
    law: '4.2',
    picture: 'moving',
  },
  {
    title: 'Battle',
    text: 'Two dice are rolled. The attacker deals the higher roll in hits and the defender the lower one, but nobody rolls more hits than they have warriors there. A defender without warriors takes 1 hit more.',
    law: '4.3',
    picture: 'battle',
  },
  {
    title: 'Ambush',
    text: 'An attacked player can play an ambush card of the clearing’s suit to deal 2 hits before the dice. An ambush card from the attacker cancels it.',
    law: '4.3.1',
    picture: 'ambush',
  },
  {
    title: 'Cards',
    text: 'Spend a card for its suit, or craft it for what it says. To craft, you need your crafting pieces in clearings of the suits in its bottom left corner. Birds count as any suit.',
    law: '4.1',
    picture: 'cards',
  },
  {
    title: 'Dominance',
    text: 'With 10 points or more, most factions can play a dominance card. You stop scoring, and win if you rule the clearings it names at the start of your Birdsong.',
    law: '3.3',
    picture: 'dominance',
  },
];

/** How this table works, which no rulebook says. */
export const AT_THIS_TABLE = [
  'Click a piece or a card, or drag it. The places where it can go get a violet edge.',
  'To move, click your warriors and then an arrow. The numbers beside the place say how many go.',
  'Click an action on your board. If it is faded, point at it to read why.',
  'Click another player’s board to read more, or to lay all of it on the map.',
  'Stuck? “All choices”, on the right, lists everything you can do.',
  'Undo takes back your last step. Once dice or new cards are out, the others have to agree.',
];
