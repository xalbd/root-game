import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { giveCard, subjectCard } from '../../rules/cards.ts';
import { craftedItems, handOf, isPresent, matchesClearing } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import type { TurnAction } from './action.ts';
import { POINTS_FOR_AIDING_ALLY, STEPS } from './board.ts';
import { costOf, exhaust, pickedItems, pickItems, readyItems } from './items.ts';
import { hereOf, othersOf, record, relationOf } from './state.ts';

/** Law 9.5.4: "a player", so a coalition partner too. A parameter says what to exhaust, if there is a choice. */
export const aid: TurnAction = {
  law: '9.5.4',
  options(g, seat) {
    const items = readyItems(g, seat);
    if (items.length === 0) return [];
    const choice = pickItems(items, 1);
    const pay = choice.param ? choice : { costs: costOf(seat, items.slice(0, 1)) };
    const here = hereOf(g, seat);
    const cards = handOf(g, seat).filter((card) => matchesClearing(g, card, here));
    return othersOf(g, seat)
      .filter((x) => isPresent(g, here, x))
      .flatMap((target) =>
        cards.map(
          (card): Option => ({
            id: `aid:${target}:${card}`,
            action: 'aid',
            label: `Give ${getCard(card).name} to`,
            subject: { type: 'card', card },
            from: { at: 'hand', seat },
            to: { at: 'hand', seat: target },
            target,
            ...pay,
          }),
        ),
      );
  },
  otherwise(g, seat) {
    if (readyItems(g, seat).length === 0) return 'You have no face-up, undamaged item to exhaust.';
    const here = hereOf(g, seat);
    if (!othersOf(g, seat).some((x) => isPresent(g, here, x))) return 'No other player has pieces here.';
    return "You have no card that matches your clearing's suit.";
  },
  take(c, seat, o, param) {
    if (o.target === undefined) throw new Error(`${o.id} is not about a player`);
    exhaust(c, seat, pickedItems(readyItems(c, seat), 1, param));
    c.emit({ type: 'named', seat, name: 'Aid' });
    giveCard(c, seat, subjectCard(o), { zone: 'hand', seat: o.target });
    c.push('vagabond.aid', 'item', { to: o.target } satisfies Aided);
  },
};

type Aided = { to: Seat };
/** What an Aid brings: first an item, if they have any, then the relationship. */
export const aided: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { to } = f.data as Aided;
    const crafted = craftedItems(c, to);
    if (f.step === 'relationship' || crafted.length === 0) {
      c.pop();
      return improve(c, seat, to);
    }
    c.ask({
      seat,
      kind: 'vagabond.aid',
      lawRef: '9.5.4',
      prompt: 'Take a crafted item in return for your aid?',
      options: [
        ...crafted.map(
          ({ id, item }): Option => ({
            id: `take:${id}`,
            action: 'takeItem',
            label: `Take the ${item}`,
            subject: { type: 'item', id, item },
            from: { at: 'items', seat: to },
            to: { at: 'items', seat },
          }),
        ),
        { id: 'nothing', action: 'takeNothing', label: 'Take nothing' },
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, { subject }) {
    c.goto('relationship');
    if (subject?.type !== 'item') return;
    const item = { id: subject.id, item: subject.item };
    const from = { zone: 'seat', seat: (f.data as Aided).to } as const;
    c.emit({ type: 'itemMoved', item, from, to: { zone: 'seat', seat } });
  },
};

/** Law 9.2.9.1, 9.2.9.2.1 and 9.2.9.3.3. An Aid counts once: towards one improvement, or as aid to an ally. */
function improve(c: Ctx, seat: Seat, to: Seat) {
  const { status, aided } = relationOf(c, seat, to);
  const step = STEPS[status];
  const count = step ? aided + 1 : 0;
  record(c, seat, { type: 'aided', seat: to, count });
  if (status === 'allied') {
    return score(c, [{ seat, points: POINTS_FOR_AIDING_ALLY, reason: 'aiding an ally' }]);
  }
  if (!step || count < step.aids) return;
  record(c, seat, { type: 'relationshipChanged', seat: to, status: step.to });
  score(c, [{ seat, points: step.points, reason: 'improving a relationship' }]);
}
