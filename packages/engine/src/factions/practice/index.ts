import type { Option, Unavailable } from '../../core/decisions.ts';
import type { FactionModule, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, FactionId, GameState, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { drawCards } from '../../rules/cards.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { clearingsOf, inSupply, warriorsAt } from '../../rules/queries.ts';

const ACTIONS_PER_TURN = 3;
/** The corners. The first two are opposite each other. */
const HOMES = ['c1', 'c12', 'c3', 'c9'];
/** Everybody starts with warriors here too, so that there is something to fight over at once. */
const MEETING_PLACE = 'c6';

function homeOf(seat: Seat): ClearingId {
  const home = HOMES[seat];
  if (!home) throw new Error(`no home for seat ${seat}`);
  return home;
}

/** Only for tests of the server and the client: three actions from move, battle, recruit and draw. */
const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') return c.goto('act', { actionsLeft: ACTIONS_PER_TURN });
    const { actionsLeft } = f.data as { actionsLeft: number };
    const { options, unavailable } =
      actionsLeft > 0
        ? turnActions(c, seat)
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
  answer(c, f, { seat }, o, param) {
    if (o.action === 'end') return c.pop();
    const { actionsLeft } = f.data as { actionsLeft: number };
    c.goto('act', { actionsLeft: actionsLeft - 1 });
    if (o.action === 'move') takeMove(c, seat, o, param);
    else if (o.action === 'battle') takeBattle(c, seat, o);
    else if (o.action === 'recruit') placePieces(c, seat, 'warrior', homeOf(seat));
    else if (o.action === 'draw') drawCards(c, seat);
    else throw new Error(`unknown action ${o.id}`);
  },
};

function turnActions(g: Game, seat: Seat) {
  const moves = moveOptions(g, seat);
  const battles = battleOptions(g, seat);
  const options: Option[] = [...moves, ...battles];
  const unavailable: Unavailable[] = [];
  if (moves.length === 0) {
    unavailable.push({
      action: 'move',
      reason: clearingsOf(g).some((at) => warriorsAt(g, at, seat) > 0)
        ? 'You must rule the clearing you leave or the one you enter.'
        : 'You have no warriors on the map.',
      lawRef: '4.2.1',
    });
  }
  if (battles.length === 0) {
    unavailable.push({ action: 'battle', reason: 'You share no clearing with an enemy.', lawRef: '4.3' });
  }
  if (inSupply(g, seat, 'warrior') > 0) {
    options.push({
      id: 'recruit',
      action: 'recruit',
      label: 'Recruit',
      subject: { type: 'warrior', seat },
      to: inClearing(homeOf(seat)),
    });
  } else {
    unavailable.push({ action: 'recruit', reason: 'You have no warriors left.', lawRef: 'practice' });
  }
  if (g.s.deck.length + g.s.discard.length > 0) {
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

const frames = { 'practice.daylight': daylight };

export const practiceFaction = (id: FactionId): FactionModule => ({
  id,
  setupOrder: 'A',
  pieces: { warrior: { kind: 'warrior', count: 14 } },
  initial: () => null,
  phases: { daylight: 'practice.daylight' },
  frames,
  crafters: () => [],
  evolve(_own, e) {
    throw new Error(`unknown event ${e.type}`);
  },
  redact(e) {
    throw new Error(`${e.type} has no visibility rule`);
  },
  summary: () => null,
  hooks: {
    // Not in the Law: warriors score, so that a game with nothing else in it can end.
    removalPoints: (_g, { seat }, { pieces }) => ({
      points: pieces.filter((p) => p.by === seat && p.kind === 'warrior').reduce((n, p) => n + p.count, 0),
      reason: 'practice: warriors removed',
    }),
  },
});

/** Tests rearrange the board before the first decision, so this is done before the game begins. */
export function arrangePractice(s: GameState, practising: readonly FactionId[]) {
  s.seats.forEach(({ faction, supply }, seat) => {
    if (!practising.includes(faction)) return;
    supply.warrior = (supply.warrior ?? 0) - 6;
    for (const [at, count] of [[homeOf(seat), 4] as const, [MEETING_PLACE, 2] as const]) {
      const { warriors } = s.board[at] ?? {};
      if (warriors) warriors[seat] = count;
    }
  });
}
