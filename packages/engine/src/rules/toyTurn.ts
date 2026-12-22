import type { FrameHandler } from '../core/runtime.ts';
import type { GameState, Option, Seat, Unavailable } from '../core/types.ts';
import { adjacentTo, isEnemy, mayMove, warriorsAt } from './queries.ts';

const ACTIONS_PER_TURN = 3;
type Turn = { actionsLeft: number };

/** A stand-in turn until the factions arrive: three actions from move, battle, recruit and draw. */
export const toyTurn: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') {
      return c.goto('act', { actionsLeft: ACTIONS_PER_TURN });
    }
    if (f.step === 'end') {
      const next = (seat + 1) % c.s.seats.length;
      c.emit({ type: 'turnStarted', seat: next, number: c.s.turn.number + 1 });
      return c.goto('start', null);
    }
    const { actionsLeft } = f.data as Turn;
    const { options, unavailable } =
      actionsLeft > 0
        ? turnActions(c.s, seat)
        : {
            options: [],
            unavailable: ['move', 'battle', 'recruit', 'draw'].map((action) => ({
              action,
              reason: 'You have used all your actions this turn.',
              lawRef: 'practice',
            })),
          };
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: 'practice',
      prompt: actionsLeft > 0 ? `Choose an action (${actionsLeft} left)` : 'No actions left. End your turn.',
      options: [...options, { id: 'end', action: 'end', label: 'End turn' }],
      unavailable,
    });
  },
  answer(c, f, d, o, param) {
    if (o.action === 'end') return c.goto('end');
    const { actionsLeft } = f.data as Turn;
    c.goto('act', { actionsLeft: actionsLeft - 1 });
    const from = o.from?.at === 'clearing' ? o.from.clearing : null;
    const to = o.to?.at === 'clearing' ? o.to.clearing : null;
    if (o.action === 'move' && from && to) {
      c.emit({ type: 'warriorsMoved', seat: d.seat, actor: d.seat, from, to, count: Number(param) });
    } else if (o.action === 'battle' && to && o.target !== undefined) {
      c.push('battle', 'start', { attacker: d.seat, defender: o.target, at: to, ambush: null });
    } else if (o.action === 'recruit' && to) {
      c.emit({ type: 'warriorsPlaced', seat: d.seat, at: to, count: 1 });
    } else if (o.action === 'draw') {
      c.draw(d.seat);
    } else throw new Error(`unknown action ${o.id}`);
  },
};

function turnActions(s: GameState, seat: Seat) {
  const options: Option[] = [];
  const unavailable: Unavailable[] = [];
  const warrior = { type: 'warrior', seat } as const;
  const mine = Object.keys(s.warriors).filter((at) => warriorsAt(s, at, seat) > 0);
  const place = (clearing: string) => ({ at: 'clearing', clearing }) as const;

  for (const from of mine) {
    for (const to of adjacentTo(s, from)) {
      if (!mayMove(s, seat, from, to)) continue;
      options.push({
        id: `move:${from}:${to}`,
        action: 'move',
        label: 'Move',
        subject: warrior,
        from: place(from),
        to: place(to),
        param: { type: 'count', min: 1, max: warriorsAt(s, from, seat) },
      });
    }
  }
  if (!options.length) {
    unavailable.push({
      action: 'move',
      reason: mine.length
        ? 'You must rule the clearing you leave or the one you enter.'
        : 'You have no warriors on the map.',
      lawRef: '4.2.1',
    });
  }

  const battles = mine.flatMap((at) =>
    s.seats.flatMap((_, target): Option[] =>
      isEnemy(s, seat, target) && warriorsAt(s, at, target) > 0
        ? [{ id: `battle:${at}:${target}`, action: 'battle', label: 'Battle', to: place(at), target }]
        : [],
    ),
  );
  options.push(...battles);
  if (!battles.length) {
    unavailable.push({
      action: 'battle',
      reason: 'You share no clearing with an enemy.',
      lawRef: '4.3',
    });
  }

  const home = homeOf(s, seat);
  if ((s.seats[seat]?.supply ?? 0) > 0) {
    options.push({
      id: 'recruit',
      action: 'recruit',
      label: 'Recruit',
      subject: warrior,
      to: place(home),
    });
  } else {
    unavailable.push({ action: 'recruit', reason: 'You have no warriors left.', lawRef: 'practice' });
  }
  if (s.deck.length + s.discard.length > 0) {
    options.push({
      id: 'draw',
      action: 'draw',
      label: 'Draw a card',
      from: { at: 'deck' },
      to: { at: 'hand', seat },
    });
  } else {
    unavailable.push({ action: 'draw', reason: 'There are no cards left to draw.', lawRef: '2.1' });
  }
  return { options, unavailable };
}

/** The corners. The first two are opposite each other. */
const HOMES = ['c1', 'c12', 'c3', 'c9'];
/** Everybody starts with warriors here too, so that there is something to fight over at once. */
export const MEETING_PLACE = 'c6';
export function homeOf(_s: GameState, seat: Seat): string {
  const home = HOMES[seat];
  if (!home) throw new Error(`no home for seat ${seat}`);
  return home;
}
