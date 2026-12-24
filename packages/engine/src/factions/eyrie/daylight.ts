import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { CardSuit, Seat } from '../../core/types.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { handOf } from '../../rules/queries.ts';
import { endPhase } from '../../rules/turn.ts';
import { currentColumn, openOrders } from './decree.ts';
import { askForLeader, takeLeader } from './leaders.ts';
import { orderOptions, refusedOrders, takeOrder } from './orders.ts';
import type { Column } from './state.ts';
import { fallIntoTurmoil } from './turmoil.ts';

const LAW: Record<Column, string> = {
  recruit: '7.5.2.1',
  move: '7.5.2.2',
  battle: '7.5.2.3',
  build: '7.5.2.4',
};
const HOW: Record<Column, (where: string) => string> = {
  recruit: (where) => `recruit at a roost in ${where}`,
  move: (where) => `move from ${where}`,
  battle: (where) => `battle in ${where}`,
  build: (where) => `build a roost in ${where} you rule`,
};

/** Law 7.5. The Decree goes on by itself: each time this runs, it asks for one more card. */
export const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    switch (f.step) {
      case 'start':
        return craft(c, seat);
      case 'decree':
        return resolve(c, seat);
      case 'turmoil':
        return c.goto('leader', { prompt: fallIntoTurmoil(c, seat) });
      case 'leader':
        return askForLeader(c, seat, {
          kind: 'eyrie.turmoil',
          lawRef: '7.7.3',
          prompt: (f.data as { prompt: string }).prompt,
        });
      default:
        return finish(c, seat);
    }
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    switch (o.action) {
      case 'craft':
        return craftCard(c, seat, o);
      case 'resolve':
        return c.goto('decree');
      case 'end':
        return c.pop();
      case 'chooseLeader':
        takeLeader(c, seat, o);
        return endPhase(c); // 7.7.4
      default: {
        const column = currentColumn(c, seat);
        if (!column) throw new Error('the Decree is done');
        if (takeOrder(c, seat, column, o, param)) c.goto('turmoil');
      }
    }
  },
};

/** Law 7.5.1. Skipped only for reasons that everyone can see. */
function craft(c: Ctx, seat: Seat) {
  const shared = sharedActions(c, seat);
  if (handOf(c, seat).length === 0 && shared.options.length === 0) return c.goto('decree');
  const crafts = craftOptions(c, seat);
  c.ask({
    seat,
    kind: 'eyrie.craft',
    lawRef: '7.5.1',
    prompt: 'Craft cards before you resolve the Decree',
    options: [
      ...crafts.options,
      ...shared.options,
      { id: 'resolve', action: 'resolve', label: 'Resolve the Decree' },
    ],
    unavailable: [...crafts.unavailable, ...shared.unavailable],
  });
}

/** Each suit is told, because a bird card could take the last clearing that another card needs. */
function cardsLeft(left: { suit: CardSuit }[]): string {
  const suits = [...new Set(left.map((o) => o.suit))];
  if (left.length === 1) return '';
  // Without a bird card, the order itself names the suits.
  if (suits.length === 1 || (suits.length === left.length && !suits.includes('bird')))
    return ` (${left.length} cards left)`;
  const counts = suits.map((suit) => `${left.filter((o) => o.suit === suit).length} ${suit}`);
  return ` (${counts.join(', ')} left)`;
}

/** Law 7.5.2. Always asked, even before certain turmoil: a shared action may still save them. */
function resolve(c: Ctx, seat: Seat) {
  const column = currentColumn(c, seat);
  if (!column) return c.goto('end');
  const left = openOrders(c, seat, column);
  const suits = [...new Set(left.map((o) => o.suit))];
  const order = HOW[column](suits.includes('bird') ? 'any clearing' : `a ${suits.join(' or ')} clearing`);
  const orders = orderOptions(c, seat, column);
  const shared = sharedActions(c, seat);
  const isHopeless = orders.options.every((o) => o.action === 'turmoil');
  c.ask({
    seat,
    kind: 'eyrie.decree',
    lawRef: LAW[column],
    prompt: isHopeless ? `Turmoil! You can't ${order}` : `Decree: ${order}${cardsLeft(left)}`,
    options: [...orders.options, ...shared.options],
    unavailable: [...orders.unavailable, ...shared.unavailable],
    refused: refusedOrders(c, seat, column),
  });
}

/** Dominance cards and effects can still be used after the last order. */
function finish(c: Ctx, seat: Seat) {
  const shared = sharedActions(c, seat);
  c.ask({
    seat,
    kind: 'eyrie.end',
    lawRef: '7.5',
    prompt: 'You have resolved the Decree',
    options: [...shared.options, { id: 'end', action: 'end', label: 'End Daylight' }],
    unavailable: shared.unavailable,
  });
}
