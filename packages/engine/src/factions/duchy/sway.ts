import { getCard } from '../../content/index.ts';
import type { Option, Param } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, ClearingSuit, Json, Seat } from '../../core/types.ts';
import { giveCard, useHelper } from '../../rules/cards.ts';
import { clearingsOf, frogHelper, handOf, isPresent, suitsOf } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { type Choices, together, unavailable } from '../choices.ts';
import { MINISTER_IDS, MINISTERS, type Minister, SWAY } from './board.ts';
import { crownsLeft, isSwayed, ownOf, rankOf, revealedZone } from './state.ts';

const LAW = '12.5.3';
/** Every group of suits. */
const GROUPS = Array.from({ length: 15 }, (_, n) =>
  (['fox', 'rabbit', 'mouse', 'frog'] as ClearingSuit[]).filter((_suit, i) => (n + 1) & (1 << i)),
);

/** Law 12.5.3.2: each clearing with Duchy pieces lets them reveal one matching card. Birds match any of them. */
function revealable(g: Game, seat: Seat, wild = frogHelper(g, seat) ? 1 : 0) {
  const places = clearingsOf(g).filter((at) => isPresent(g, at, seat));
  const clearingsOfSuit = (suits: ClearingSuit[]) =>
    places.filter((at) => suitsOf(g, at).some((suit) => suits.includes(suit))).length;
  const cards = handOf(g, seat).filter((card) => {
    const { suit } = getCard(card);
    if (suit === 'bird' || (suit === 'frog' && wild > 0)) return places.length > 0;
    return clearingsOfSuit([suit]) > 0;
  });
  // Cards of these suits can't be more than the clearings of these suits. If that holds for every group, they fit.
  // One frog may count as a bird, if a card allows it.
  const limits = GROUPS.map((suits) => ({
    count: clearingsOfSuit(suits) + (suits.includes('frog') ? wild : 0),
    of: cards.filter((card) => suits.some((suit) => suit === getCard(card).suit)),
    why: tooManyOf(suits, clearingsOfSuit(suits)),
  }));
  const most = Math.min(
    places.length,
    cards.length,
    ...limits.map(({ count, of }) => count + cards.length - of.length),
  );
  return { cards, limits, most };
}

function tooManyOf(suits: ClearingSuit[], count: number) {
  const [last = '', ...others] = suits.toReversed();
  const list = (word: string) => [others.toReversed().join(', '), last].filter(Boolean).join(` ${word} `);
  const clearings = `${count} ${list('or')} clearing${count === 1 ? '' : 's'}`;
  return `At most ${count} ${list('or')} card${count === 1 ? '' : 's'}: you have pieces in ${clearings}.`;
}

/** One option for each minister who can be swayed, and a reason for everyone else. */
export function swayOptions(g: Game, seat: Seat): Choices {
  const { cards, limits, most } = revealable(g, seat);
  const held = handOf(g, seat).length;
  const choices = MINISTER_IDS.filter((minister) => !isSwayed(g, seat, minister)).map((minister): Choices => {
    const { name, rank } = MINISTERS[minister];
    const { cards: size, points } = SWAY[rank];
    const no = (reason: string) => {
      const { options, unavailable: missing } = unavailable('sway', reason, LAW);
      return { options, unavailable: missing.map((u) => ({ ...u, note: name })) };
    };
    if (crownsLeft(ownOf(g, seat), rank) === 0) return no(`You have no crown left for a ${rank}.`);
    if (held < size) return no(`It takes ${size} cards, and you have ${held}.`);
    if (most < size)
      return no(
        `It takes ${size} cards, each for a matching clearing with your pieces, and you can only show ${most}.`,
      );
    const atMost = limits.filter(({ count, of }) => of.length > count && count < size);
    const param: Param = { type: 'subset', size, of: cards, ...(atMost.length > 0 && { atMost }) };
    const option: Option = {
      id: `sway:${minister}`,
      action: 'sway',
      label: `Sway the ${name}`,
      from: { at: 'hand', seat },
      points,
      param,
      // Law 12.6.1.
      ...(cards.some((card) => getCard(card).suit === 'bird') && {
        consequences: ['Birds you reveal are discarded in the Evening. The other cards come back.'],
      }),
    };
    return { options: [option], unavailable: [] };
  });
  return together(choices);
}

/** Law 12.5.3.3. */
export function takeSway(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  const minister = o.id.replace('sway:', '') as Minister;
  const cards = param as CardId[];
  // Whether they would fit without a frog that counts as another suit.
  const { limits, cards: plain } = revealable(c, seat, 0);
  const fits =
    cards.every((card) => plain.includes(card)) &&
    limits.every(({ count, of }) => of.filter((card) => cards.includes(card)).length <= count);
  for (const card of cards) giveCard(c, seat, card, revealedZone(seat));
  const frog = cards.find((card) => getCard(card).suit === 'frog');
  if (!fits && frog) useHelper(c, seat, frog, []);
  c.emit({ type: 'faction', seat, event: { type: 'swayed', minister } });
  const { points } = SWAY[rankOf(minister)];
  score(c, [{ seat, points, reason: `swaying the ${MINISTERS[minister].name}` }]);
}
