import {
  applyIntent,
  type CardId,
  type GameState,
  type Json,
  redactEvent,
  type Seat,
  type Session,
  setUp,
  startSession,
  TOY_FACTIONS,
  undoStatus,
  viewFor,
} from '@root/engine';
import type { PublicLogEntry, RoomState } from '@root/protocol';
import { makeNames } from '../lib/names.ts';
import { factionsOf } from '../lib/seats.ts';

/* Real games made with the engine, so that the client is tested against what the server would send. */

const NAMES = ['Ana', 'Ben', 'Cat', 'Dov'];

/** With the engine's stand-in factions, which start on the map and have simple turns. */
export function newGame(players = 2, change?: (s: GameState) => void): Session {
  const s = setUp(TOY_FACTIONS.slice(0, players), [1, 2, 3, 4]);
  change?.(s);
  return startSession(s);
}

/** The Marquise in seat 0 against the Eyrie, set up and at the first question of the first turn. */
export function realGame(change?: (s: GameState) => void, factions = ['marquise', 'eyrie']): Session {
  const s = setUp(factions, [1, 2, 3, 4]);
  change?.(s);
  let game = startSession(s);
  for (const id of ['keep:c1', 'sawmill:c1', 'workshop:c5', 'recruiter:c4', 'leader:despot'])
    game = act(game, id);
  return game;
}

/** The Alliance in seat 0 has the first turn, with these supporters. The Marquise and the Eyrie follow. */
export const allianceGame = (supporters: CardId[], change?: (s: GameState) => void): Session =>
  realGame(
    (s) => {
      const rest = (cards: CardId[]) => cards.filter((card) => !supporters.includes(card));
      s.hands = s.hands.map(rest);
      s.deck = [...rest(s.deck), ...supporters.toReversed()];
      change?.(s);
    },
    ['alliance', 'marquise', 'eyrie'],
  );

/** The Vagabond in seat 0 has the first turn, as this character in forest D. The Marquise and the Eyrie follow. */
export function vagabondGame(character = 'thief', change?: (s: GameState) => void): Session {
  const game = realGame(change, ['vagabond', 'marquise', 'eyrie']);
  return act(act(game, character), 'forest:D');
}

export function act(s: Session, optionId: string, param?: Json): Session {
  const d = s.state.pending[0];
  if (!d) throw new Error('nobody has anything to decide');
  const r = applyIntent(s, d.seat, {
    decisionId: d.id,
    optionId,
    ...(param === undefined ? {} : { param }),
  });
  if (!r.ok) throw new Error(r.error);
  return r.session;
}

export const publicLog = (s: Session, viewer: Seat | null): PublicLogEntry[] =>
  s.log.map((e) =>
    'events' in e ? { ...e, events: e.events.map((x) => redactEvent(s.state, x, viewer)) } : e,
  );

export function roomFor(s: Session, viewer: Seat | null): RoomState {
  const view = viewFor(s.state, viewer);
  return {
    type: 'state',
    code: 'BCDFGH',
    status: view.winners.length ? 'finished' : 'playing',
    readOnly: false,
    players: view.seats.map(({ seat, faction }) => ({
      id: seat + 1,
      name: NAMES[seat] ?? '',
      seat,
      faction,
      connected: true,
    })),
    map: s.state.setup.map,
    deckId: s.state.setup.deck,
    ...(s.state.setup.landmarks && { landmarks: s.state.setup.landmarks }),
    ...(s.state.setup.hirelings && { hirelings: s.state.setup.hirelings }),
    boxes: null,
    you: viewer === null ? null : viewer + 1,
    version: s.version,
    view,
    declinesAmbushes: false,
    log: { from: 0, entries: publicLog(s, viewer) },
    undo: { mode: viewer === null ? 'none' : undoStatus(s, viewer).mode, request: null },
    rejoin: { mine: null, toAnswer: [] },
    next: null,
  };
}

export const namesFor = (s: Session) =>
  makeNames(roomFor(s, null).players, factionsOf(viewFor(s.state, null)), {
    mapId: s.state.setup.map,
    ...(s.state.terrain && { terrain: s.state.terrain }),
  });

export const decisionOf = (s: Session) => {
  const d = s.state.pending[0];
  if (!d) throw new Error('nobody has anything to decide');
  return d;
};
