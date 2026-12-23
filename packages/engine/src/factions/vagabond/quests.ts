import { findQuest } from '../../content/quests.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, HeldItem, QuestInfo, Seat, Suit } from '../../core/types.ts';
import { drawCards, subjectCard } from '../../rules/cards.ts';
import { seatOf } from '../../rules/hooks.ts';
import { suitsOf } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import type { TurnAction } from './action.ts';
import { costOf, exhaust, readyItems } from './items.ts';
import { hereOf } from './state.ts';

/** Names of the faction's own piles. */
export const DECK = 'questDeck';
export const OPEN = 'quests';
export const DONE = 'questsDone';
export const OPEN_QUESTS = 3;
const REWARD_CARDS = 2;

export const questsIn = (g: Game, seat: Seat, pile: string): CardId[] => seatOf(g, seat).piles[pile] ?? [];
function questInfo(id: CardId): QuestInfo {
  const quest = findQuest(id);
  if (!quest) throw new Error(`unknown quest ${id}`);
  return quest;
}

/** Does nothing if there are none left. */
export function drawQuest(c: Ctx, seat: Seat) {
  const card = questsIn(c, seat, DECK).at(-1);
  if (card === undefined) return;
  const from = { zone: 'pile', seat, pile: DECK } as const;
  c.emit({ type: 'cardMoved', card, from, to: { zone: 'pile', seat, pile: OPEN } });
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

/** Law 9.5.5. The reward is part of the option, since nothing is learned before choosing it. */
export const quest: TurnAction = {
  law: '9.5.5',
  options(g, seat) {
    // Law 3.3.1: without a score marker there are no points to choose.
    const scores = seatOf(g, seat).victory.type === 'points';
    return openHere(g, seat)
      .filter((q) => itemsFor(g, seat, q))
      .flatMap((q) => {
        const points = doneOf(g, seat, q.suit) + 1;
        const reward = (id: string, label: string): Option => ({
          id: `quest:${q.id}:${id}`,
          action: 'quest',
          label: `${q.name}: ${label}`,
          subject: { type: 'card', card: q.id },
          from: { at: 'pile', seat, pile: OPEN },
          to: { at: 'pile', seat, pile: DONE },
          costs: costOf(seat, itemsFor(g, seat, q) ?? []),
        });
        return [
          ...(scores
            ? [{ ...reward('points', points === 1 ? 'score 1 point' : `score ${points} points`), points }]
            : []),
          reward('cards', `draw ${REWARD_CARDS} cards`),
        ];
      });
  },
  otherwise: (g, seat) =>
    openHere(g, seat).length === 0
      ? "None of the open quests match your clearing's suit."
      : "You don't have both items that a quest here needs, face up and undamaged.",
  take(c, seat, o) {
    const card = subjectCard(o);
    const { suit } = questInfo(card);
    exhaust(
      c,
      seat,
      (itemsFor(c, seat, questInfo(card)) ?? []).map((i) => i.id),
    );
    const pile = (name: string) => ({ zone: 'pile', seat, pile: name }) as const;
    c.emit({ type: 'named', seat, name: 'Quest' });
    c.emit({ type: 'cardMoved', card, from: pile(OPEN), to: pile(DONE) });
    if (o.id.endsWith(':points')) {
      score(c, [{ seat, points: doneOf(c, seat, suit), reason: 'completing a quest' }]);
    } else drawCards(c, seat, REWARD_CARDS);
    drawQuest(c, seat);
  },
};
