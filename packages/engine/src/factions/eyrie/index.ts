import type { FactionModule, FrameHandler, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { drawAndDiscard } from '../../rules/cards.ts';
import { pieceCrafters } from '../../rules/craft.ts';
import { score } from '../../rules/score.ts';
import { birdsong } from './birdsong.ts';
import { drawCount, eveningPoints } from './board.ts';
import { daylight } from './daylight.ts';
import { currentColumn, isDone, ordersIn, unsettledColumn } from './decree.ts';
import { hooks, leadersLeft } from './leaders.ts';
import { obstacleTo } from './orders.ts';
import { prospects } from './prospects.ts';
import { setup } from './setup.ts';
import {
  type Column,
  type EyrieEvent,
  type EyrieSummary,
  evolve,
  initial,
  type Own,
  ownOf,
  redact,
} from './state.ts';
import { turmoilCost } from './turmoil.ts';

/** Law 7.6. */
const evening: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    c.pop();
    score(c, [{ seat, points: eveningPoints(c, seat), reason: 'roosts' }]);
    drawAndDiscard(c, seat, drawCount(c, seat), '7.6.2');
  },
};

function summary(g: Game, seat: Seat): EyrieSummary {
  const now = g.s.turn.seat === seat && g.s.turn.phase === 'daylight';
  const column = (name: Column) =>
    ordersIn(g, seat, name).map((o) => {
      const done = now && isDone(g, seat, o);
      return { card: o.card, suit: o.suit, done, stuck: !done && obstacleTo(g, seat, name, o.suit) !== null };
    });
  return {
    leader: ownOf(g, seat).leader,
    leadersLeft: leadersLeft(g, seat),
    decree: {
      recruit: column('recruit'),
      move: column('move'),
      battle: column('battle'),
      build: column('build'),
    },
    current: (now && (unsettledColumn(g, seat) ?? currentColumn(g, seat))) || null,
    points: eveningPoints(g, seat),
    draw: drawCount(g, seat),
    turmoilCost: turmoilCost(g, seat),
  };
}

/** The Eyrie Dynasties (Law 7). */
export const eyrie: FactionModule<Own, EyrieEvent> = {
  id: 'eyrie',
  isMilitant: true,
  setupOrder: 'B',
  startsInCorner: true,
  pieces: { warrior: { kind: 'warrior', count: 20 }, roost: { kind: 'building', count: 7 } },
  piles: { recruit: 'all', move: 'all', battle: 'all', build: 'all' },
  initial,
  setup: 'eyrie.setup',
  phases: { birdsong: 'eyrie.birdsong', daylight: 'eyrie.daylight', evening: 'eyrie.evening' },
  // Evening ends with its last step, after which nothing else may be done (Law 1.4.3).
  offers: { birdsong: 'end', daylight: 'none', evening: 'start' },
  frames: {
    'eyrie.setup': setup,
    'eyrie.birdsong': birdsong,
    'eyrie.daylight': daylight,
    'eyrie.evening': evening,
  },
  crafters: (g, seat) => pieceCrafters(g, seat, 'roost'), // 7.2.1
  evolve,
  redact,
  summary,
  prospects,
  hooks,
};
