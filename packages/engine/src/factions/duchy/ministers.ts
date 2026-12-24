import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, Json, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions } from '../../rules/actions.ts';
import { discard, useHelper } from '../../rules/cards.ts';
import { handOf, helpersOf, inSupply, isOfSuit, whyOne } from '../../rules/queries.ts';
import { isScoring, score } from '../../rules/score.ts';
import type { Choices } from '../choices.ts';
import { builtOf, MINISTERS, type Minister, TUNNEL } from './board.ts';
import { buildOptions, hasSite } from './construction.ts';
import { ownOf, rankOf } from './state.ts';

export const LAW: Record<Minister, string> = {
  foremole: '12.5.2.1',
  captain: '12.5.2.2',
  marshal: '12.5.2.3',
  brigadier: '12.5.2.4',
  banker: '12.5.2.5',
  mayor: '12.5.2.6',
  duchess: '12.5.2.7',
  baron: '12.5.2.8',
  earl: '12.5.2.9',
};
/** What they do, as a player would call it. */
const DEEDS: Record<Minister, string> = {
  foremole: 'build with any card',
  captain: 'battle',
  marshal: 'move',
  brigadier: '2 moves or 2 battles',
  banker: 'score for cards',
  mayor: 'act as another minister',
  duchess: 'score for the tunnels',
  baron: 'score for markets',
  earl: 'score for citadels',
};

/** Whom the Mayor can stand in for (Law 12.5.2.6), whether or not they have acted themselves. */
export const understudies = (g: Game, seat: Seat): Minister[] =>
  ownOf(g, seat).swayed.filter((x) => x !== 'mayor' && rankOf(x) !== 'lord');

/** What a lord scores now. */
export function lordPoints(g: Game, seat: Seat, minister: Minister): number {
  if (minister === 'duchess') return inSupply(g, seat, TUNNEL) === 0 ? 2 : 0;
  if (minister === 'baron') return builtOf(g, seat, 'market');
  return minister === 'earl' ? builtOf(g, seat, 'citadel') : 0;
}

/** Why a minister has nothing to do, or null. Never depends on which cards are in the hand. */
function idle(g: Game, seat: Seat, minister: Minister): string | null {
  const hasNoCard = handOf(g, seat).length === 0;
  switch (minister) {
    case 'foremole':
      if (hasNoCard) return 'You have no card to reveal.';
      return hasSite(g, seat) ? null : 'No clearing you rule has room for a building you have left.';
    case 'captain':
      return battleOptions(g, seat).length > 0
        ? null
        : 'None of your warriors share a clearing with an enemy.';
    case 'marshal':
      return moveOptions(g, seat).length > 0 ? null : 'None of your warriors can move.';
    case 'brigadier':
      return battleOptions(g, seat).length + moveOptions(g, seat).length > 0
        ? null
        : 'None of your warriors can move or battle.';
    case 'banker':
      return hasNoCard ? 'You have no card to spend.' : null;
    case 'mayor':
      return understudies(g, seat).some((x) => idle(g, seat, x) === null)
        ? null
        : 'No other squire or noble of yours has anything to do.';
    default:
      if (!isScoring(g, seat)) return 'You no longer score points.';
      if (lordPoints(g, seat, minister) > 0) return null;
      if (minister === 'duchess') return 'Not all three tunnels are on the map.';
      return `You have no ${minister === 'baron' ? 'markets' : 'citadels'} on the map.`;
  }
}

/** One option for each of these ministers. The Mayor's choice of another one works the same way. */
export function ministerOptions(g: Game, seat: Seat, ministers: Minister[], worked: Minister[]): Choices {
  const found: Choices = { options: [], unavailable: [] };
  for (const minister of ministers) {
    const { name } = MINISTERS[minister];
    const reason = worked.includes(minister) ? 'They have already acted this turn.' : idle(g, seat, minister);
    const points = lordPoints(g, seat, minister);
    if (reason) found.unavailable.push({ action: 'minister', note: name, reason, lawRef: LAW[minister] });
    else
      found.options.push({
        id: `minister:${minister}`,
        action: 'minister',
        label: `${name}: ${DEEDS[minister]}`,
        ...(points > 0 && { points }),
      });
  }
  return found;
}

/** What the player can choose once one of them acts. Lords and the Mayor have nothing here. */
export function deedOptions(g: Game, seat: Seat, minister: Minister): Option[] {
  switch (minister) {
    case 'foremole':
      return buildOptions(g, seat, 'foremole').options;
    case 'captain':
      return battleOptions(g, seat);
    case 'marshal':
      return moveOptions(g, seat);
    case 'brigadier':
      return [...moveOptions(g, seat), ...battleOptions(g, seat)];
    case 'banker':
      return deposits(g, seat);
    default:
      throw new Error(`${minister} asks nothing`);
  }
}

/** Law 12.5.2.5. Birds go with any suit, but no two other suits go together. */
function deposits(g: Game, seat: Seat): Option[] {
  const cards = handOf(g, seat);
  const option: Option = {
    id: 'bank',
    action: 'bank',
    label: 'Spend cards of one suit',
    from: { at: 'hand', seat },
    to: { at: 'discard' },
  };
  if (cards.length === 1)
    return [{ ...option, label: 'Spend your only card', points: 1, spends: [...cards] }];
  const suitOf = (card: CardId) => getCard(card).suit;
  const clash = (a: CardId, b: CardId) =>
    suitOf(a) !== suitOf(b) && suitOf(a) !== 'bird' && suitOf(b) !== 'bird';
  // One card of each of these suits may count as another suit.
  const wild = helpersOf(g, seat).map((x) => x.suit);
  const isWildCard = (card: CardId) => wild.includes(suitOf(card));
  const others = cards.filter((card) => !isWildCard(card) && suitOf(card) !== 'bird');
  const pairs = cards.flatMap((a, i) => cards.slice(i + 1).map((b) => [a, b] as const));
  const alike = pairs.filter(([a, b]) => isWildCard(a) && suitOf(a) === suitOf(b));
  const atMost = [
    ...pairs
      .filter(([a, b]) => clash(a, b) && !isWildCard(a) && !isWildCard(b))
      .map(([a, b]) => ({ count: 1, of: [a, b], why: 'All must be of one suit, or birds.' })),
    ...alike.flatMap(([a, b]) => others.map((x) => ({ count: 2, of: [a, b, x], why: whyOne(suitOf(a)) }))),
    ...alike.flatMap(([a, b]) =>
      alike
        .filter(([x]) => wild.indexOf(suitOf(a)) < wild.indexOf(suitOf(x)))
        .map((two) => ({ count: 3, of: [a, b, ...two], why: whyOne(suitOf(a)) })),
    ),
  ];
  const size = Math.max(
    ...cards.map((a) => {
      const fit = cards.filter((b) => isOfSuit(b, suitOf(a))).length;
      if (suitOf(a) === 'bird') return fit;
      return fit + wild.filter((suit) => suit !== suitOf(a) && cards.some((b) => suitOf(b) === suit)).length;
    }),
  );
  return [
    {
      ...option,
      param: { type: 'subset', min: 1, size, of: [...cards], ...(atMost.length > 0 && { atMost }) },
    },
  ];
}
export function takeDeposit(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  const cards = (param ?? o.spends) as CardId[];
  const suitOf = (card: CardId) => getCard(card).suit;
  const plain = cards.filter((card) => suitOf(card) !== 'bird');
  const helpers = helpersOf(c, seat);
  const count = (card: CardId) => plain.filter((x) => suitOf(x) === suitOf(card)).length;
  const fixed = plain.find((card) => count(card) > 1 || !helpers.some((x) => x.suit === suitOf(card)));
  // With one card of each, the suit is that of whoever would have to be discarded otherwise.
  const costly = plain.find((card) => helpers.some((x) => x.suit === suitOf(card) && x.per === 'card'));
  const [suit] = [fixed, costly, plain[0]].flatMap((card) => (card ? [suitOf(card)] : []));
  for (const card of cards) discard(c, seat, card);
  if (suit) for (const card of plain) useHelper(c, seat, card, [suit]);
  score(c, [{ seat, points: cards.length, reason: 'the Banker' }]);
}
