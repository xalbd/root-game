import type {
  BotChoice,
  FactionId,
  HirelingId,
  Json,
  LandmarkId,
  PlayerView,
  PublicEvent,
  Seat,
} from '@root/engine';
import { z } from 'zod';

/*
 * How the browser and a game room talk.
 *
 *   POST /api/rooms                 -> CreateRoomReply
 *   POST /api/rooms/:code/players   JoinRequest -> JoinReply
 *   GET  /api/rooms/:code/ws        WebSocket: ClientMessage up, ServerMessage down
 *
 * The text `ping` gets `pong` back without waking the room.
 *
 * A player's token is their only credential. It is sent in the first WebSocket message, never in a URL, and
 * lives after the # in a personal link, which browsers don't send to servers.
 *
 * Someone who has lost their token asks to rejoin. They get a new token at once, but until another player confirms
 * who they are, it only shows them their own request. Then it becomes the player's token, and the old one stops
 * working.
 */

/** No vowels or lookalikes, so codes are easy to read out and don't spell anything. */
export const ROOM_CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
export const ROOM_CODE_LENGTH = 6;
export const roomCode = z
  .string()
  .toUpperCase()
  .regex(new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`));

export const joinRequest = z.object({ name: z.string().trim().min(1).max(20) });
export type JoinRequest = z.infer<typeof joinRequest>;
export type CreateRoomReply = { code: string };
export type JoinReply = { playerId: number; token: string };

const json: z.ZodType<Json> = z.json();
export const intent = z.object({
  decisionId: z.string().max(40),
  optionId: z.string().max(200),
  param: json.optional(),
});

export const clientMessage = z.discriminatedUnion('type', [
  /** Always first. Without a token, or with one that nobody has confirmed yet, you watch as a spectator. */
  z.object({ type: z.literal('hello'), token: z.string().max(100).optional() }),
  z.object({ type: z.literal('start') }),
  /** Before the start only. Null gives it up. */
  z.object({ type: z.literal('chooseFaction'), faction: z.string().max(40).nullable() }),
  /** Before the start only, for everybody: the expansions to play with, or null to use everything. */
  z.object({ type: z.literal('chooseBoxes'), boxes: z.array(z.string().max(40)).max(20).nullable() }),
  /** One of them, so that two people can change different ones at the same moment. */
  z.object({ type: z.literal('chooseBox'), box: z.string().max(40), isIn: z.boolean() }),
  /** Before the start only, for everybody. */
  z.object({ type: z.literal('chooseMap'), map: z.string().max(40) }),
  z.object({ type: z.literal('chooseDeck'), deck: z.string().max(40) }),
  /** The cards that three hirelings are dealt from (Law 19.6.1). An empty list is for a game without them. */
  z.object({ type: z.literal('chooseHirelings'), from: z.array(z.string().max(40)).max(40) }),
  /** How many landmarks are dealt, and which of them can be (Law 19.5.1). */
  z.object({
    type: z.literal('chooseLandmarks'),
    count: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    from: z.array(z.string().max(40)).max(20),
  }),
  /**
   * The advanced setup (Law 19), or null for the standard one. `from` are the factions that can be drafted (Law 19.8), or
   * null if everybody chooses in the lobby.
   */
  z.object({
    type: z.literal('chooseSetup'),
    advanced: z.object({ from: z.array(z.string().max(40)).max(40).nullable() }).nullable(),
  }),
  /** How a Clockwork bot plays (Law of Rootbotics 3.3), whether or not it is in the game yet. */
  z.object({
    type: z.literal('chooseClockwork'),
    faction: z.string().max(40),
    level: z.enum(['easy', 'default', 'challenging', 'nightmare']),
    traits: z.array(z.string().max(40)).max(10),
    /** Only for the Vagabot. Without one, chance decides. */
    character: z.string().max(40).optional(),
  }),
  /** Before the start only: a computer player, with a faction that nobody has, or null in a draft. */
  z.object({ type: z.literal('addComputer'), faction: z.string().max(40).nullable() }),
  /** Before the start only: yourself, a computer player, or a player who isn't connected. */
  z.object({ type: z.literal('removePlayer'), playerId: z.number().int() }),
  z.object({ type: z.literal('intent'), intent }),
  /** Says what the player saw, so that an undo never takes back something else or asks unexpectedly. */
  z.object({ type: z.literal('undo'), expectedVersion: z.number().int(), mode: z.enum(['free', 'ask']) }),
  z.object({ type: z.literal('answerUndo'), requestId: z.number().int(), approve: z.boolean() }),
  /** For a spectator, once the game has started: take the place of a player who is away. */
  z.object({ type: z.literal('askToRejoin'), playerId: z.number().int() }),
  z.object({ type: z.literal('cancelRejoin') }),
  z.object({ type: z.literal('answerRejoin'), requestId: z.number().int(), approve: z.boolean() }),
  /** Say no to every ambush until your next turn, without being asked. Nobody else can tell. */
  z.object({ type: z.literal('declineAmbushes'), on: z.boolean() }),
  /** After the game: the code of a new room, for everybody here to go on to. The first one counts. */
  z.object({ type: z.literal('nextRoom'), code: roomCode }),
  /** How the table looked at this version. Nobody else is told. */
  z.object({ type: z.literal('lookBack'), version: z.number().int().min(0) }),
]);
export type ClientMessage = z.infer<typeof clientMessage>;

/** WebSocket close code: this socket had to make room for a newer one. Don't reconnect without being asked. */
export const CLOSE_REPLACED = 4001;

export interface PlayerInfo {
  id: number;
  name: string;
  /** Assigned at random when the game starts (Law 5.1.1). */
  seat: Seat | null;
  /** Chosen in the lobby, or null as long as it is still to be drafted. No two players have the same. */
  faction: FactionId | null;
  connected: boolean;
  /** Played by the server. Always connected. */
  computer?: true;
}

export type PublicLogEntry =
  | { type: 'start'; version: number; events: PublicEvent[] }
  | { type: 'step'; version: number; seat: Seat; events: PublicEvent[] }
  | { type: 'undo'; version: number; seat: Seat; toVersion: number; agreed: boolean }
  | { type: 'rejoin'; version: number; seat: Seat; by: Seat };

/** Everything the client shows. Sent whole on every change; only the log is sent in parts. */
export interface RoomState {
  type: 'state';
  code: string;
  status: 'lobby' | 'playing' | 'finished';
  /** Saved under other rules than the server runs now: it can be looked at, but nothing can be done. */
  readOnly: boolean;
  players: PlayerInfo[];
  /** The id of the map that is played on. Any player can choose another before the start. */
  map: string;
  /** The same for the deck. */
  deckId: string;
  /** The cards that hirelings are dealt from (Law 19.6). Without this, there are none. */
  hirelings?: HirelingId[];
  /** The advanced setup (Law 19). `from` are the factions that can be drafted, or null if they were chosen here. */
  advanced?: { from: FactionId[] | null };
  /** How the Clockwork bots play. One that isn't listed plays as its board says. */
  clockwork?: Record<FactionId, BotChoice>;
  /** How many landmarks are dealt, and out of which. Without this, none. */
  landmarks?: { count: 0 | 1 | 2; from: LandmarkId[] };
  /** The expansions that are used beside the base game, or null if everything can be. */
  boxes: string[] | null;
  /** Your player id, or null for a spectator. */
  you: number | null;
  version: number;
  view: PlayerView | null;
  /** You say no to ambushes until your next turn. */
  declinesAmbushes: boolean;
  /** Your question has no answer but no, and is about to be answered for you. */
  goesOn?: true;
  /** `entries` replace the client's log from index `from` onwards. */
  log: { from: number; entries: PublicLogEntry[] };
  undo: {
    /** What the Undo button would do for you. */
    mode: 'none' | 'free' | 'ask';
    request: { id: number; by: Seat; approvals: Seat[] } | null;
  };
  rejoin: {
    /** Your own open request. */
    mine: RejoinRequest | null;
    /** Open requests that you may answer, oldest first. */
    toAnswer: RejoinRequest[];
  };
  /** Where the same people play again, once a player has opened a room for it. */
  next: NextRoom | null;
}

/**
 * The answer to `lookBack`: what the same seat could see then, with nothing to decide. It is the first position at or
 * after the version asked for that still exists, because undo deletes the ones it takes back.
 */
export interface Past {
  type: 'past';
  version: number;
  view: PlayerView;
}

export interface NextRoom {
  code: string;
  /** The player who opened it. */
  by: number;
}

/** Somebody asks for the place of this player. */
export interface RejoinRequest {
  id: number;
  playerId: number;
}
/** `returned`: the player came back, on their old device or through another request. */
export type RejoinEnd = 'declined' | 'returned' | 'expired' | 'cancelled' | 'game-over';

export type ErrorCode =
  | 'bad-message'
  | 'bad-token'
  | 'no-such-room'
  | 'room-full'
  | 'already-started'
  | 'not-enough-players'
  | 'not-a-player'
  | 'not-started'
  | 'too-many-rooms'
  | 'too-many-requests'
  /** Any refusal from the engine, such as an answer to an old question. */
  | 'refused';
export type ErrorReply = { error: ErrorCode; detail?: string };
/** An action that is refused gets the current state first, then the error. */
export type ServerMessage =
  | RoomState
  | ({ type: 'error' } & ErrorReply)
  | Past
  /** Only to the socket that asked: the token that starts to work once another player agrees. */
  | { type: 'rejoinAsked'; token: string }
  /** Your request ended without success, and its token is worthless. Comes after the state. */
  | { type: 'rejoinEnded'; playerId: number; why: RejoinEnd };
