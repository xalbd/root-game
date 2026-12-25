import { findQuest } from '../../content/quests.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, HeldItem, QuestInfo, Seat, Suit } from '../../core/types.ts';
import { drawCards, subjectCard } from '../../rules/cards.ts';
import { seatOf } from '../../rules/hooks.ts';
import { suitsOf } from '../../rules/queries.ts';
import { isScoring, score } from '../../rules/score.ts';
import type { TurnAction } from './action.ts';
import { costOf, exhaust, paidItems, payAny, pickedItems, pickItems, readyItems } from './items.ts';
import { hereOf, isSpent, ONCE, ownOf, useUp } from './state.ts';

/** Names of the faction's own piles. */
export const DECK = 'questDeck';
export const OPEN = 'quests';
export const DONE = 'questsDone';
export const OPEN_QUESTS = 3;
const REWARD_CARDS = 2;

/** Who has the deck and the open quests, which both Vagabonds share (Law 9.7.2). */
const keeperOf = (g: Game, seat: Seat, pile: string): Seat =>
  pile === DONE ? seat : (ownOf(g, seat).questsWith ?? seat);
export const questsIn = (g: Game, seat: Seat, pile: string): CardId[] =>
  seatOf(g, keeperOf(g, seat, pile)).piles[pile] ?? [];
const inPile = (g: Game, seat: Seat, pile: string) =>
  ({ zone: 'pile', seat: keeperOf(g, seat, pile), pile }) as const;
function questInfo(id: CardId): QuestInfo {
  const quest = findQuest(id);
  if (!quest) throw new Error(`unknown quest ${id}`);
  return quest;
}

/** Does nothing if there are none left. */
export function drawQuest(c: Ctx, seat: Seat) {
  const card = questsIn(c, seat, DECK).at(-1);
  if (card === undefined) return;
  c.emit({ type: 'cardMoved', card, from: inPile(c, seat, DECK), to: inPile(c, seat, OPEN) });
}

/** The two items to exhaust, or null if they aren't both ready. */
function itemsFor(g: Game, seat: Seat, { items: [first, second] }: QuestInfo): HeldItem[] | null {
  const a = readyItems(g, seat, first)[0];
  const b = readyItems(g, seat, second).find((i) => i.id !== a?.id);
  return a && b ? [a, b] : null;
}
const openHere = (g: Game, seat: Seat): QuestInfo[] => {
  const suits = suitsOf(g, hereOf(g, seat));
  return questsIn(g, seat, OPEN)
    .map(questInfo)
    .filter((q) => suits.includes(q.suit));
};
const doneOf = (g: Game, seat: Seat, suit: Suit): number =>
  questsIn(g, seat, DONE).filter((id) => questInfo(id).suit === suit).length;

/** The two rewards for a quest, as options that need what they exhaust. */
function rewards(g: Game, seat: Seat, q: QuestInfo, action: string, name = q.name): Option[] {
  // Law 3.3.1: without a score marker there are no points to choose.
  const scores = isScoring(g, seat);
  const points = doneOf(g, seat, q.suit) + 1;
  const reward = (id: string, label: string): Option => ({
    id: `${action}:${q.id}:${id}`,
    action,
    label: `${name}: ${label}`,
    subject: { type: 'card', card: q.id },
    from: { at: 'pile', seat, pile: OPEN },
    to: { at: 'pile', seat, pile: DONE },
  });
  return [
    ...(scores
      ? [{ ...reward('points', points === 1 ? 'score 1 point' : `score ${points} points`), points }]
      : []),
    reward('cards', `draw ${REWARD_CARDS} cards`),
  ];
}
/** Once its items are paid for. Returns the quest. */
function complete(c: Ctx, seat: Seat, o: Option): CardId {
  const card = subjectCard(o);
  c.emit({ type: 'cardMoved', card, from: inPile(c, seat, OPEN), to: inPile(c, seat, DONE) });
  if (o.id.endsWith(':points')) {
    const points = doneOf(c, seat, questInfo(card).suit);
    score(c, [{ seat, points, reason: 'completing a quest' }]);
  } else drawCards(c, seat, REWARD_CARDS);
  drawQuest(c, seat);
  return card;
}

const NO_QUEST = "None of the open quests match your clearing's suit.";

/** Law 9.5.5. The reward is part of the option, since nothing is learned before choosing it. */
export const quest: TurnAction = {
  law: '9.5.5',
  options: (g, seat) =>
    openHere(g, seat).flatMap((q) => {
      const items = itemsFor(g, seat, q);
      return items ? rewards(g, seat, q, 'quest').map((o) => ({ ...o, costs: costOf(seat, items) })) : [];
    }),
  otherwise: (g, seat) =>
    openHere(g, seat).length === 0
      ? NO_QUEST
      : "You don't have both items that a quest here needs, face up and undamaged.",
  take(c, seat, o) {
    const items = itemsFor(c, seat, questInfo(subjectCard(o))) ?? [];
    exhaust(
      c,
      seat,
      items.map((i) => i.id),
    );
    c.emit({ type: 'named', seat, name: 'Quest' });
    complete(c, seat, o);
  },
};

/** What to exhaust if another item stands in for the `missing` one: the real one, and what can take its place. */
function improvised(g: Game, seat: Seat, { items }: QuestInfo, missing: number) {
  const [real] = readyItems(g, seat, items[1 - missing]);
  // One that is the right item anyway stands in for nothing.
  const others = readyItems(g, seat).filter((i) => i.id !== real?.id && i.item !== items[missing]);
  return real && others.length > 0 ? { real, others } : null;
}

/** Law 26.7.2: any ready item counts as another one, and is damaged for it. */
export const improvise: TurnAction = {
  law: '26.7.2',
  options(g, seat) {
    if (isSpent(g, seat)) return [];
    return openHere(g, seat).flatMap((q) =>
      q.items.flatMap((item, i) => {
        const way = q.items[0] === q.items[1] && i > 0 ? null : improvised(g, seat, q, i);
        if (!way) return [];
        const choice = pickItems(way.others, 1);
        const paid = choice.param ? [way.real] : [way.real, ...way.others.slice(0, 1)];
        return rewards(
          g,
          seat,
          q,
          `improvise-${i}`,
          `${q.name}, damaging another item in place of the ${item}`,
        ).map((o) => ({
          ...o,
          action: 'improvise',
          ...choice,
          costs: costOf(seat, paid),
        }));
      }),
    );
  },
  otherwise: (g, seat) =>
    isSpent(g, seat)
      ? ONCE
      : openHere(g, seat).length === 0
        ? NO_QUEST
        : 'You need one of the two items of a quest here and any other one, face up and undamaged.',
  take(c, seat, o, param) {
    const missing = Number(o.id.slice('improvise-'.length).split(':')[0]);
    const way = improvised(c, seat, questInfo(subjectCard(o)), missing);
    if (!way) throw new Error(`${o.id} can't be paid for`);
    const [stand] = pickedItems(way.others, 1, param) as [string];
    useUp(c, seat);
    c.emit({ type: 'named', seat, name: 'Improvise' });
    exhaust(c, seat, [way.real.id, stand]);
    c.emit({ type: 'itemsChanged', seat, ids: [stand], damaged: true });
    complete(c, seat, o);
  },
};

const ANY_TWO = 2;
/** Law 26.10.2: any two items, and the quest goes back into the deck. */
export const con: TurnAction = {
  law: '26.10.2',
  options(g, seat) {
    const items = readyItems(g, seat);
    if (isSpent(g, seat) || items.length < ANY_TWO) return [];
    return openHere(g, seat).flatMap((q) =>
      rewards(g, seat, q, 'con').map((o) => ({ ...o, ...payAny(seat, items, ANY_TWO) })),
    );
  },
  otherwise: (g, seat) =>
    isSpent(g, seat)
      ? ONCE
      : openHere(g, seat).length === 0
        ? NO_QUEST
        : 'You need two items that are face up and undamaged.',
  take(c, seat, o, param) {
    useUp(c, seat);
    exhaust(c, seat, paidItems(readyItems(c, seat), ANY_TWO, param));
    c.emit({ type: 'named', seat, name: 'Con' });
    const card = complete(c, seat, o);
    c.emit({ type: 'cardMoved', card, from: inPile(c, seat, DONE), to: inPile(c, seat, DECK) });
    const order = c.shuffle([...questsIn(c, seat, DECK)]);
    c.emit({ type: 'pileShuffled', seat: keeperOf(c, seat, DECK), pile: DECK, order });
  },
};
