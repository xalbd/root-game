import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { cardOptions, drawCards, giveCard, subjectCard } from '../../rules/cards.ts';
import { offerEffects, sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { canPlace, clearingsOf, handOf, partiesOf, warriorsAt } from '../../rules/queries.ts';
import { roostsOf } from './board.ts';
import { COLUMNS, columns, columnZone } from './decree.ts';
import { obstacleTo } from './orders.ts';

/** Law 7.4.2. */
const MOST_ADDED = 2;
type Added = { count: number; bird: boolean };

/** Law 7.4. */
export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    switch (f.step) {
      case 'start':
        c.goto('emergency');
        // An effect may bring a card, and then there is no emergency. Otherwise the next menu has them all.
        if (handOf(c, seat).length === 0) offerEffects(c, 'start', true);
        return;
      case 'emergency': // 7.4.1
        if (handOf(c, seat).length === 0) {
          c.emit({ type: 'named', seat, name: 'Empty hand' });
          drawCards(c, seat);
        }
        return c.goto('add', { count: 0, bird: false } satisfies Added);
      case 'add': {
        const added = f.data as Added;
        // Also asked if only bird cards are left, because skipping it would tell everyone.
        if (added.count === MOST_ADDED || handOf(c, seat).length === 0) return c.goto('roost');
        return askForOrder(c, seat, added);
      }
      default:
        return newRoost(c, seat);
    }
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'done') return c.goto('roost');
    if (o.action === 'newRoost' && o.to?.at === 'clearing') return found(c, seat, o.to.clearing);
    const column = columns.find((x) => o.to?.at === 'pile' && o.to.pile === x);
    if (!column) throw new Error(`${o.id} names no column`);
    const card = subjectCard(o);
    const { count, bird } = f.data as Added;
    giveCard(c, seat, card, columnZone(seat, column));
    c.goto('add', { count: count + 1, bird: bird || getCard(card).suit === 'bird' } satisfies Added);
  },
};

function askForOrder(c: Ctx, seat: Seat, { count, bird }: Added) {
  const hand = handOf(c, seat).filter((card) => !bird || getCard(card).suit !== 'bird');
  const first = count === 0;
  // Adding both cards is one step, so nothing else comes between them (Law 1.4.2).
  const shared = first ? sharedActions(c, seat) : { options: [], unavailable: [] };
  c.ask({
    seat,
    kind: 'eyrie.add',
    lawRef: '7.4.2',
    prompt: first ? 'Add a card to the Decree' : 'Add a second card to the Decree?',
    options: [
      ...columns.flatMap((column) => {
        const to = columnZone(seat, column);
        return cardOptions(hand, 'addToDecree', 'Add', { zone: 'hand', seat }, to).map((o): Option => {
          const card = subjectCard(o);
          const obstacle = obstacleTo(c, seat, column, getCard(card).suit);
          return {
            ...o,
            id: `add:${column}:${card}`,
            label: `${o.label} to ${COLUMNS[column]}`,
            ...(obstacle ? { note: 'not possible now', obstacle } : {}),
          };
        });
      }),
      ...shared.options,
      ...(first ? [] : [{ id: 'done', action: 'done', label: 'Add no more' }]),
    ],
    unavailable: [
      ...shared.unavailable,
      ...(bird
        ? [
            {
              action: 'addToDecree',
              reason: 'You can add only one bird card each turn, and you already have.',
              lawRef: '7.4.2',
            },
          ]
        : []),
    ],
  });
}

const FLOCK = 3;
/** Law 7.4.3: among the clearings with room for a roost where nobody stops them, those with the fewest warriors. */
function newRoostSites(g: Game, seat: Seat): ClearingId[] {
  const crowd = (at: ClearingId) => partiesOf(g).reduce((n, x) => n + warriorsAt(g, at, x), 0);
  // Wherever a roost may go, so may warriors.
  const sites = clearingsOf(g).filter((at) => canPlace(g, seat, 'roost', at));
  const fewest = Math.min(...sites.map(crowd));
  return sites.filter((at) => crowd(at) === fewest);
}

function newRoost(c: Ctx, seat: Seat) {
  if (roostsOf(c, seat).length > 0) return c.pop();
  const sites = newRoostSites(c, seat);
  const [only] = sites;
  if (only === undefined) return c.pop();
  if (sites.length === 1) return found(c, seat, only);
  const shared = sharedActions(c, seat);
  c.ask({
    seat,
    kind: 'eyrie.roost',
    lawRef: '7.4.3',
    prompt: 'You have no roosts left. Choose where to place a new one, with three warriors.',
    options: [
      ...sites.map(
        (at): Option => ({
          id: `roost:${at}`,
          action: 'newRoost',
          label: 'Place a new roost',
          subject: { type: 'piece', seat, kind: 'building', name: 'roost' },
          from: { at: 'supply', seat },
          to: inClearing(at),
        }),
      ),
      ...shared.options,
    ],
    unavailable: shared.unavailable,
  });
}
/** With fewer than three warriors left, all of them come (Law 1.5.4). */
function found(c: Ctx, seat: Seat, at: ClearingId) {
  c.emit({ type: 'named', seat, name: 'No roosts left' });
  placePieces(c, seat, 'roost', at);
  placePieces(c, seat, 'warrior', at, FLOCK);
  c.pop();
}
