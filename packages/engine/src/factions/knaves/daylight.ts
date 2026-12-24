import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { HeldItem, Seat } from '../../core/types.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { handOf } from '../../rules/queries.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { fight } from './battle.ts';
import { CAPTAINS, DEED_IDS, DEEDS, isDeed, TRICKS } from './board.ts';
import { captainBattles, deedOptions, takeDeed } from './deeds.ts';
import { filchOptions, takeFilch } from './filch.ts';
import { captainMoves, takeCaptainMove } from './moves.ts';
import { actingAt, ownOf, readyItems, say } from './state.ts';

const LAW = '18.5.1';
const ACTIONS = 4;
const LATE_ACTIONS = 3;
/** `items` are those a Captain is about to use as if they were something else. */
type Day = { left: number; filched: boolean; tricked: boolean; items?: string[] };

const start = (g: Game, seat: Seat): Day => ({
  left: ownOf(g, seat).isLate ? LATE_ACTIONS : ACTIONS,
  filched: false,
  tricked: false,
});
/** What is left of this turn, for everyone to see. Null outside the seat's own Daylight. */
export function dayOf(g: Game, seat: Seat): { left: number; of: number } | null {
  const { turn, stack, winners } = g.s;
  if (turn.seat !== seat || turn.phase !== 'daylight' || winners.length > 0) return null;
  const all = start(g, seat);
  const day = stack.find((f) => f.kind === 'knaves.daylight')?.data as Day | null | undefined;
  return { left: (day ?? all).left, of: all.left };
}

/** Law 18.5. */
export const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') return c.goto('act', start(c, seat));
    const day = f.data as Day;
    if (day.items) return askForDeed(c, seat, day.items);
    const none: Choices = { options: [], unavailable: [] };
    const { options, unavailable: missing } = together([
      day.left > 0 ? actions(c, seat, day) : none,
      sharedActions(c, seat),
    ]);
    // Anything else would tell the others about dominance cards.
    if (options.length === 0 && handOf(c, seat).length === 0) return retire(c, seat);
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: LAW,
      prompt: promptFor(c, seat, day.left),
      options: [...options, { id: 'end', action: 'end', label: 'Retire and go to Evening' }],
      unavailable: missing,
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return retire(c, seat);
    const { items, ...day } = f.data as Day;
    if (o.action === 'back') return c.goto('act', day);
    if (o.action === 'trick') {
      const [only] = readyItems(c, seat);
      return c.goto('act', { ...day, items: (param as string[] | undefined) ?? (only ? [only.id] : []) });
    }
    const left = day.left - 1;
    if (isDeed(o.action)) {
      c.goto('act', { ...day, left, tricked: day.tricked || items !== undefined });
      return takeDeed(c, seat, o, param);
    }
    c.goto('act', { ...day, left, filched: day.filched || o.action === 'filch' });
    if (o.action === 'filch') return takeFilch(c, seat, o);
    if (o.action === 'move') return takeCaptainMove(c, seat, o, param);
    fight(c, seat, 'battle', o);
  },
};

function promptFor(g: Game, seat: Seat, left: number): string {
  const { acting } = ownOf(g, seat);
  const name = acting ? CAPTAINS[acting].name : 'Captain';
  if (left === 0) return `Your ${name} has no actions left.`;
  if (!actingAt(g, seat)) return `Your ${name} is gone from the map and can do nothing more.`;
  return `Act with your ${name} (${left} ${left === 1 ? 'action' : 'actions'} left).`;
}

/** Law 18.5.2. */
function retire(c: Ctx, seat: Seat) {
  const { acting } = ownOf(c, seat);
  c.pop();
  if (acting) say(c, seat, { type: 'retired', captain: acting });
}

function actions(g: Game, seat: Seat, day: Day): Choices {
  // The prompt says so.
  if (!actingAt(g, seat)) return { options: [], unavailable: [] };
  return together([
    orElse(captainMoves(g, seat), () => unavailable('move', 'Your Captain cannot move.', '4.2')),
    orElse(captainBattles(g, seat), () =>
      unavailable('battle', 'There is no enemy with your Captain.', '18.5.1.2'),
    ),
    day.filched ? unavailable('filch', 'You have filched this turn.', '18.5.1.3') : filchOptions(g, seat),
    deedOptions(g, seat, DEED_IDS, (deed) => {
      const [item] = readyItems(g, seat, DEEDS[deed].item);
      return item ? [item] : null;
    }),
    trickOptions(g, seat, day),
  ]);
}

/** Law 23.3.2, 23.4.2, 23.10.2: first the items, and then what they are flipped for. */
function trickOptions(g: Game, seat: Seat, day: Day): Choices {
  const { acting } = ownOf(g, seat);
  const trick = acting && TRICKS[acting];
  if (!trick) return { options: [], unavailable: [] };
  const { name } = CAPTAINS[acting];
  const no = (reason: string) => unavailable('trick', reason, trick.lawRef);
  if (trick.oncePerTurn && day.tricked) return no(`The ${name} has done this already this turn.`);
  const ready = readyItems(g, seat);
  if (ready.length < trick.items) return no('You have too few items face up.');
  if (deedOptions(g, seat, trick.deeds, () => []).options.length === 0)
    return no('None of the actions it allows is possible now.');
  const keys = Object.fromEntries(ready.map(({ id, item }) => [id, { type: 'item' as const, id, item }]));
  return {
    options: [
      {
        id: 'trick',
        action: 'trick',
        label: `${name}: flip any ${trick.items === 1 ? 'item' : `${trick.items} items`}`,
        ...(ready.length > 1 && {
          param: { type: 'subset', size: trick.items, of: ready.map((x) => x.id), keys },
        }),
      },
    ],
    unavailable: [],
  };
}
function askForDeed(c: Ctx, seat: Seat, ids: string[]) {
  const { acting } = ownOf(c, seat);
  const trick = acting && TRICKS[acting];
  if (!trick) throw new Error('this Captain has no such ability');
  const items = readyItems(c, seat).filter((x): x is HeldItem => ids.includes(x.id));
  const { options, unavailable: missing } = deedOptions(c, seat, trick.deeds, () => items);
  const back: Option = { id: 'back', action: 'back', label: 'Do something else' };
  c.ask({
    seat,
    kind: 'knaves.trick',
    lawRef: trick.lawRef,
    prompt: `Flip ${items.map((x) => `the ${x.item}`).join(' and ')} for which action?`,
    options: [...options, back],
    unavailable: missing,
  });
}
