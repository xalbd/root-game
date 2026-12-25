import {
  ASKED_ANYWAY,
  answerUndo,
  applyIntent,
  type BotChoice,
  CLOCKWORK,
  clashIn,
  crowdIn,
  DECKS,
  decide,
  draftFrom,
  EXPANSIONS,
  type FactionId,
  type GameState,
  HIRELING_COUNT,
  type HirelingId,
  isBotTable,
  isFactionIn,
  isInBoxes,
  LANDMARKS,
  type LogEntry,
  logRejoin,
  MAPS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  OFFERED_FACTIONS,
  OFFERED_HIRELINGS,
  openRequest,
  playsLike,
  redactEvent,
  requestUndo,
  rules,
  SECONDS,
  type Seat,
  type Session,
  type SessionResult,
  STANDARD,
  setUp,
  startSession,
  type Table,
  UNDRAFTED,
  undoStatus,
  viewFor,
  whyNoDraft,
} from '@root/engine';
import type {
  ClientMessage,
  ErrorCode,
  ErrorReply,
  NextRoom,
  Past,
  PublicLogEntry,
  RejoinEnd,
  RoomState,
} from '@root/protocol';
import { randomSeed, shuffle, thinkingTime } from './random.ts';

/*
 * What a room does, with nothing about where it is stored or how messages travel, so that it can run on any
 * host. Rooms are never changed in place: an action returns a new one, which the host saves and then shows.
 */

export interface Player {
  id: number;
  name: string;
  tokenHash: string;
  seat: Seat | null;
  faction: FactionId | null;
  /** The server plays for them. They have no token, so nobody can speak for them or take their place. */
  computer?: true;
  /** Until their next turn. Only they are told. */
  declinesAmbushes?: boolean;
}

/** Someone without a token wants the place of a player who is away. */
export interface Rejoin {
  id: number;
  playerId: number;
  /** Becomes the player's when another player agrees. */
  tokenHash: string;
  /** Players who can't answer: the one it is about, and any who rejoined since, as they may be the one asking. */
  barred: number[];
  expiresAt: number;
}

/** Who is behind a socket. Both are null for an ordinary spectator. */
export interface Viewer {
  playerId: number | null;
  /** The request to rejoin that they made. It gives them nothing but its status. */
  rejoinId: number | null;
}

export const REJOIN_EXPIRY_MS = 24 * 60 * 60 * 1000;
export const MAX_REJOINS = 4;

export interface Room {
  code: string;
  players: Player[];
  /** Chosen in the lobby. Without one, it is the standard one. */
  map?: string;
  /** The same for the deck. */
  deck?: string;
  /** The same for landmarks. Without them, none are dealt. */
  landmarks?: Landmarks;
  /** The hireling cards they are dealt from. Without any, there are none. */
  hirelings?: HirelingId[];
  /** Without it, everybody sets up as their faction board says. */
  advanced?: Advanced;
  /** How the Clockwork bots play. One that isn't here plays as its board says. */
  clockwork?: Record<FactionId, BotChoice>;
  /** The expansions it is played with, beside the base game. Null, or nothing in an old room, if everything can be used. */
  boxes?: string[] | null;
  /** Never reused, or the open tab of a player who left would speak for whoever joined next. */
  nextPlayerId: number;
  /** Open requests, oldest first. */
  rejoins: Rejoin[];
  /** Never reused, so a late answer can't count towards a different request. */
  nextRejoinId: number;
  session: Session | null;
  /** When to say no to the open question about an ambush, for a player who said so in advance. */
  declineAt?: { decisionId: string; time: number } | null;
  /** Where they play again after this game. */
  next?: NextRoom | null;
  /** Saved under other rules than the ones running now: it can be looked at, but not played. */
  readOnly: boolean;
}

/** A request to rejoin that is no longer open, for the host to tell whoever made it. */
export interface EndedRejoin {
  id: number;
  playerId: number;
  how: 'approved' | RejoinEnd;
}
export interface Change {
  room: Room;
  /** Only this player may notice that anything changed. */
  onlyFor?: number;
  ended?: EndedRejoin[];
}
export type Outcome = ({ ok: true } & Change) | { ok: false; error: ErrorReply };
/** What only players can do. */
export type Action = Exclude<ClientMessage, { type: 'hello' | 'askToRejoin' | 'cancelRejoin' | 'lookBack' }>;

const refuse = (error: ErrorCode, detail?: string): Outcome & { ok: false } => ({
  ok: false,
  error: detail === undefined ? { error } : { error, detail },
});
/** Short, easy to tell apart, and clearly not a person. */
const COMPUTER_NAMES = ['Bot Hazel', 'Bot Clover', 'Bot Moss', 'Bot Fern', 'Bot Willow', 'Bot Bramble'];
const OLD_RULES = 'This game was saved by a different version of the rules, so it can only be viewed.';

export const newRoom = (code: string): Room => ({
  code,
  players: [],
  nextPlayerId: 1,
  boxes: [],
  rejoins: [],
  nextRejoinId: 1,
  session: null,
  readOnly: false,
});

/** Everybody needs a faction of their own. */
const seatsIn = () => Math.min(MAX_PLAYERS, OFFERED_FACTIONS.length);

export function join(
  room: Room,
  name: string,
  tokenHash: string,
): (Outcome & { ok: false }) | { ok: true; room: Room; playerId: number } {
  if (room.session) return refuse('already-started');
  if (room.readOnly) return refuse('refused', OLD_RULES);
  if (room.players.length >= seatsIn()) return refuse('room-full');
  const player: Player = { id: room.nextPlayerId, name, tokenHash, seat: null, faction: null };
  return {
    ok: true,
    room: { ...room, players: [...room.players, player], nextPlayerId: player.id + 1 },
    playerId: player.id,
  };
}

export function act(
  room: Room,
  playerId: number | null,
  action: Action,
  connected: ReadonlySet<number>,
  now: number,
): Outcome {
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return refuse('not-a-player');
  if (room.readOnly) return refuse('refused', OLD_RULES);
  if (action.type === 'start') return start(room);
  if (action.type === 'chooseFaction') return chooseFaction(room, player, action.faction);
  if (action.type === 'chooseBoxes') return chooseBoxes(room, action.boxes);
  if (action.type === 'chooseBox') return chooseBox(room, action);
  if (action.type === 'chooseMap') return chooseMap(room, action.map);
  if (action.type === 'chooseDeck') return chooseDeck(room, action.deck);
  if (action.type === 'chooseLandmarks') return chooseLandmarks(room, action);
  if (action.type === 'chooseHirelings') return chooseHirelings(room, action.from);
  if (action.type === 'chooseSetup') return chooseSetup(room, action.advanced);
  if (action.type === 'chooseClockwork') return chooseClockwork(room, action);
  if (action.type === 'addComputer') return addComputer(room, action.faction);
  if (action.type === 'removePlayer') return remove(room, player.id, action.playerId, connected);
  const { session } = room;
  const { seat } = player;
  if (!session || seat === null) return refuse('not-started');
  if (action.type === 'declineAmbushes') return declineAmbushes(room, player, action.on, now);
  if (action.type === 'nextRoom') return openNext(room, player, action.code);
  if (action.type === 'answerRejoin') {
    return answerRejoin(room, player, action.requestId, action.approve, connected, now);
  }

  const change = (): SessionResult => {
    switch (action.type) {
      case 'intent':
        return applyIntent(session, seat, action.intent);
      case 'undo':
        if (action.expectedVersion !== session.version || action.mode !== undoStatus(session, seat).mode) {
          return { ok: false, error: 'stale' };
        }
        return withConsent(requestUndo(session, seat, now, randomSeed()), room.players, now);
      case 'answerUndo':
        return answerUndo(session, seat, action.requestId, action.approve, now, randomSeed());
    }
  };
  const result = change();
  return result.ok
    ? { ok: true, room: withDeclines({ ...room, session: result.session }, room, now) }
    : refuse('refused', result.error);
}

function declineAmbushes(room: Room, player: Player, on: boolean, now: number): Outcome {
  const players = room.players.map((p) => (p === player ? { ...p, declinesAmbushes: on } : p));
  return { ok: true, onlyFor: player.id, room: withDeclines({ ...room, players }, room, now) };
}

/** Among bots nobody reads anything into a pause, so whoever has nothing to say but no is told so and not kept. */
const NOTICE_MS = 1500;

/** A question to the only person at the table that is asked for secrecy alone, such as for an ambush they don't have. */
function idleQuestion({ session, players }: Room) {
  const [person, ...others] = players.filter((p) => !p.computer);
  if (!session || !person || others.length > 0) return undefined;
  return session.state.pending.find(
    (d) =>
      d.seat === person.seat &&
      d.options.every((o) => o.id === 'decline') &&
      // Not Outrage, where the only answer shows a hand.
      d.unavailable.some((u) => u.reason.endsWith(ASKED_ANYWAY)),
  );
}

const isAskedToAmbush = (session: Session, seat: Seat | null) =>
  session.state.pending.find((d) => d.kind === 'battle.ambush' && d.seat === seat);

/** Ends what was said in advance when that player's turn begins, and sees to an open question it answers. */
function withDeclines(room: Room, before: Room, now: number): Room {
  const { session } = room;
  const idle = idleQuestion(room);
  if (!session || (!room.declineAt && !idle && !room.players.some((p) => p.declinesAmbushes))) return room;
  const { seat } = session.state.turn;
  const isNewTurn = seat !== before.session?.state.turn.seat;
  const players = room.players.map((p) =>
    p.declinesAmbushes && isNewTurn && p.seat === seat ? { ...p, declinesAmbushes: false } : p,
  );
  const asked = players
    .filter((p) => p.declinesAmbushes)
    .flatMap((p) => isAskedToAmbush(session, p.seat) ?? [])[0];
  const open = idle ?? asked;
  if (!open) return { ...room, players, declineAt: null };
  if (room.declineAt?.decisionId === open.id) return { ...room, players };
  const wait = idle ? NOTICE_MS : thinkingTime();
  return { ...room, players, declineAt: { decisionId: open.id, time: now + wait } };
}

/** Says no for a player who said so in advance, once it is time. Null if there is nothing to answer. */
export function declineInTime(room: Room, now: number): Change | null {
  const { session, declineAt } = room;
  if (!session || !declineAt || declineAt.time > now) return null;
  const { decisionId } = declineAt;
  const asked = session.state.pending.find((d) => d.id === decisionId);
  const result = asked && applyIntent(session, asked.seat, { decisionId, optionId: 'decline' });
  if (!result?.ok) return { room: { ...room, declineAt: null } };
  return { room: withDeclines({ ...room, session: result.session }, room, now) };
}

function openNext(room: Room, player: Player, code: string): Outcome {
  if (!room.session?.state.winners.length) return refuse('refused', 'not-over');
  // Two may ask at the same moment. Then everybody goes to the first room.
  if (room.next) return refuse('refused', 'next-room-exists');
  if (code === room.code) return refuse('bad-message');
  return { ok: true, room: { ...room, next: { code, by: player.id } } };
}

function remove(room: Room, by: number, id: number, connected: ReadonlySet<number>): Outcome {
  if (room.session) return refuse('already-started');
  if (!room.players.some((p) => p.id === id)) return refuse('refused', 'That player has already left.');
  const isComputer = room.players.some((p) => p.id === id && p.computer);
  if (id !== by && !isComputer && connected.has(id))
    return refuse('refused', 'You can only remove a player who is away.');
  return { ok: true, room: firstsFirst({ ...room, players: room.players.filter((p) => p.id !== id) }) };
}

/** Nobody but a computer player can have the board of a Clockwork bot. */
const openTo = ({ computer }: Player): FactionId[] => [
  ...OFFERED_FACTIONS,
  ...SECONDS,
  ...(computer ? CLOCKWORK : []),
];

function chooseFaction(room: Room, player: Player, faction: FactionId | null): Outcome {
  if (room.session) return refuse('already-started');
  if (faction !== null && !openTo(player).includes(faction)) return refuse('refused', 'no-such-faction');
  if (faction !== null && !isFactionIn(room.boxes, faction)) return refuse('refused', 'not-in-boxes');
  if (faction !== null && room.advanced?.from) return refuse('refused', 'factions-drafted');
  const owner =
    faction === null ? undefined : room.players.find((p) => p !== player && p.faction === faction);
  // A computer player doesn't mind changing places, but has to have a faction.
  if (owner && !(owner.computer && player.faction && !isBotTable([faction ?? ''])))
    return refuse('refused', 'faction-taken');
  const players = room.players.map((p) => {
    if (p === player) return { ...p, faction };
    return p === owner ? { ...p, faction: player.faction } : p;
  });
  if (clashIn(players.flatMap((p) => p.faction ?? []))) return refuse('refused', 'faction-clash');
  return { ok: true, room: firstsFirst({ ...room, players }) };
}

/** Whoever is the second of a kind becomes the first when that one is gone (Law 9.7). */
function firstsFirst(room: Room): Room {
  const taken = new Set(room.players.map((p) => p.faction));
  const players = room.players.map((p) => {
    const first = p.faction && playsLike(p.faction);
    return first && !taken.has(first) ? { ...p, faction: first } : p;
  });
  return { ...room, players };
}

/** What isn't in them any more leaves the table. Computer players take another faction. */
function chooseBoxes(room: Room, boxes: string[] | null): Outcome {
  if (room.session) return refuse('already-started');
  // In the order of the list, and each at most once.
  const known = boxes && EXPANSIONS.map((x) => x.id).filter((id) => boxes.includes(id));
  if (known && boxes && known.length < boxes.length) return refuse('refused', 'no-such-box');
  const players = room.players
    .filter((p) => !p.faction || !CLOCKWORK.includes(p.faction) || isFactionIn(known, p.faction))
    .map((p) => (p.faction && !isFactionIn(known, p.faction) ? { ...p, faction: null } : p));
  const table = { ...room, boxes: known, players };
  if (room.map && !isInBoxes(known, 'maps', room.map)) table.map = STANDARD.map;
  if (room.advanced?.from) return { ok: true, room: { ...table, advanced: { from: draftFrom(known) } } };
  return { ok: true, room: withFactions(firstsFirst(table)) };
}

function chooseBox(room: Room, { box, isIn }: { box: string; isIn: boolean }): Outcome {
  // Somebody else has just chosen everything.
  if (!room.boxes) return { ok: true, room };
  const others = room.boxes.filter((id) => id !== box);
  return chooseBoxes(room, isIn ? [...others, box] : others);
}

function chooseMap(room: Room, map: string): Outcome {
  if (room.session) return refuse('already-started');
  if (!MAPS.some((m) => m.id === map)) return refuse('refused', 'no-such-map');
  if (!isInBoxes(room.boxes, 'maps', map)) return refuse('refused', 'not-in-boxes');
  return { ok: true, room: { ...room, map } };
}

function chooseDeck(room: Room, deck: string): Outcome {
  if (room.session) return refuse('already-started');
  if (!DECKS.some((d) => d.id === deck)) return refuse('refused', 'no-such-deck');
  return { ok: true, room: { ...room, deck } };
}

type Landmarks = NonNullable<RoomState['landmarks']>;
function chooseLandmarks(room: Room, { count, from }: Landmarks): Outcome {
  if (room.session) return refuse('already-started');
  // In the order of the list, and each at most once.
  const known = LANDMARKS.map((x) => x.id).filter((id) => from.includes(id));
  if (known.length < Math.max(count, 1) || known.length < from.length)
    return refuse('refused', 'no-such-landmarks');
  return { ok: true, room: { ...room, landmarks: { count, from: known } } };
}

function chooseHirelings(room: Room, from: HirelingId[]): Outcome {
  if (room.session) return refuse('already-started');
  const known = OFFERED_HIRELINGS.map((x) => x.id).filter((id) => from.includes(id));
  if (known.length < from.length || (known.length > 0 && known.length < HIRELING_COUNT))
    return refuse('refused', 'no-such-hirelings');
  if (known.length > 0 && hasBots(room)) return refuse('refused', 'clockwork-alone');
  return { ok: true, room: { ...room, hirelings: known } };
}

const hasBots = (room: Room): boolean => isBotTable(room.players.flatMap((p) => p.faction ?? []));

type Choice = BotChoice & { faction: FactionId };
function chooseClockwork(room: Room, { faction, level, traits, character }: Choice): Outcome {
  if (room.session) return refuse('already-started');
  const bot = CLOCKWORK.includes(faction) ? rules.factions[faction]?.automaton : undefined;
  if (!bot) return refuse('refused', 'no-such-faction');
  // In the order of the list, and each at most once.
  const known = Object.keys(bot.traits).filter((id) => traits.includes(id));
  if (
    known.length < traits.length ||
    (character !== undefined && !Object.hasOwn(bot.characters ?? {}, character))
  )
    return refuse('refused', 'no-such-trait');
  const choice = { level, traits: known, ...(character !== undefined && { character }) };
  return { ok: true, room: { ...room, clockwork: { ...room.clockwork, [faction]: choice } } };
}

type Advanced = NonNullable<RoomState['advanced']>;
function chooseSetup(room: Room, advanced: Advanced | null): Outcome {
  if (room.session) return refuse('already-started');
  if (!advanced) return { ok: true, room: withFactions({ ...room, advanced: undefined }) };
  if (hasBots(room)) return refuse('refused', 'clockwork-alone');
  const { from } = advanced;
  if (!from) return { ok: true, room: withFactions({ ...room, advanced }) };
  const known = [...OFFERED_FACTIONS, ...SECONDS].filter((id) => from.includes(id));
  const isFirstThere = known.every((id) => known.includes(playsLike(id)));
  if (known.length < from.length || clashIn(known) || !isFirstThere)
    return refuse('refused', 'no-such-draft');
  if (!known.every((id) => isFactionIn(room.boxes, id))) return refuse('refused', 'not-in-boxes');
  const players = room.players.map((p) => ({ ...p, faction: null }));
  return { ok: true, room: { ...room, players, advanced: { from: known } } };
}

/** Computer players can't choose for themselves, so without a draft they get a faction that is still free. */
function withFactions(room: Room): Room {
  const taken = room.players.flatMap((p) => p.faction ?? []);
  const players = room.players.map((p) => {
    if (!p.computer || p.faction) return p;
    const faction = OFFERED_FACTIONS.find(
      (id) =>
        isFactionIn(room.boxes, id) &&
        !taken.includes(id) &&
        !clashIn([...taken, id]) &&
        !crowdIn([...taken, id]),
    );
    if (!faction) return p;
    taken.push(faction);
    return { ...p, faction };
  });
  return { ...room, players };
}

/** A Clockwork bot takes the seat of a computer player with the faction it stands for (Law of Rootbotics 3.2). */
const makesRoom = (room: Room, bot: FactionId): Room => ({
  ...room,
  players: room.players.filter((p) => !(p.computer && p.faction && clashIn([p.faction, bot]))),
});

function addComputer(before: Room, faction: FactionId | null): Outcome {
  if (before.session) return refuse('already-started');
  const room = faction && CLOCKWORK.includes(faction) ? makesRoom(before, faction) : before;
  if (room.players.length >= seatsIn()) return refuse('room-full');
  const taken = new Set(room.players.map((p) => p.name));
  const name = COMPUTER_NAMES.find((n) => !taken.has(n)) ?? 'Bot';
  const player: Player = {
    id: room.nextPlayerId,
    name,
    tokenHash: '',
    seat: null,
    faction: null,
    computer: true,
  };
  const joined = { ...room, players: [...room.players, player], nextPlayerId: player.id + 1 };
  if (room.advanced?.from) return { ok: true, room: joined };
  if (!faction) return refuse('refused', 'no-such-faction');
  if (CLOCKWORK.includes(faction) && (room.advanced || room.hirelings?.length))
    return refuse('refused', 'clockwork-alone');
  return chooseFaction(firstsFirst(joined), player, faction);
}

/** The computer player who has something to decide, unless an open request to undo should be answered first. */
export function computerToMove({ session, players, readOnly }: Room, now: number): Player | null {
  if (!session || readOnly || openRequest(session, now)) return null;
  const isAsked = (p: Player) => session.state.pending.some((d) => d.seat === p.seat);
  return players.find((p) => p.computer && isAsked(p)) ?? null;
}

/** One decision of a computer player. Null if there is none to make. */
export function moveComputer(room: Room, now: number): Change | null {
  const { session } = room;
  const seat = computerToMove(room, now)?.seat;
  if (!session || seat === undefined || seat === null) return null;
  const intent = decide(session.state, seat, randomSeed());
  const result = intent && applyIntent(session, seat, intent);
  if (!result?.ok) throw new Error(`a computer player could not answer: ${result?.error}`);
  return { room: withDeclines({ ...room, session: result.session }, room, now) };
}

/** Computer players agree to every undo, so only people are really asked. */
function withConsent(result: SessionResult, players: Player[], now: number): SessionResult {
  let agreed = result;
  for (const { computer, seat } of players) {
    const request = agreed.ok && agreed.session.undo;
    if (!computer || seat === null || !agreed.ok || !request) continue;
    agreed = answerUndo(agreed.session, seat, request.id, true, now, randomSeed());
  }
  return agreed;
}

const tableOf = ({
  map = STANDARD.map,
  deck = STANDARD.deck,
  landmarks,
  hirelings,
  advanced,
  clockwork,
  boxes,
}: Room): Table => ({
  map,
  deck,
  ...(landmarks && landmarks.count !== 0 && { landmarks: { count: landmarks.count, from: landmarks.from } }),
  ...(hirelings && hirelings.length > 0 && { hirelings }),
  ...(advanced && { advanced }),
  ...(clockwork && { clockwork }),
  ...(boxes && { boxes }),
});

const landmarksOf = ({ session, landmarks }: Room): Pick<RoomState, 'landmarks'> => {
  const chosen = session ? session.state.setup.landmarks : landmarks;
  return chosen ? { landmarks: chosen } : {};
};

const hirelingsOf = ({ session, hirelings }: Room): Pick<RoomState, 'hirelings'> => {
  const chosen = session ? session.state.setup.hirelings : hirelings;
  return chosen ? { hirelings: chosen } : {};
};

const advancedOf = ({ session, advanced }: Room): Pick<RoomState, 'advanced'> => {
  const chosen = session ? session.state.setup.advanced : advanced;
  return chosen ? { advanced: chosen } : {};
};

const clockworkOf = ({ session, clockwork }: Room): Pick<RoomState, 'clockwork'> => {
  const chosen = session ? session.state.setup.clockwork : clockwork;
  return chosen ? { clockwork: chosen } : {};
};

/** What a player plays. In a draft they choose it during the game. */
function factionOf({ session }: Room, { seat, faction }: Player): FactionId | null {
  // A game saved long ago may not have any seats that can be read.
  const seats: GameState['seats'] | undefined = session?.state.seats;
  const drafted = seat === null ? undefined : seats?.[seat]?.faction;
  const id = drafted ?? faction ?? null; // rooms from before factions have none
  return id === UNDRAFTED ? null : id;
}

function start(room: Room): Outcome {
  if (room.session) return refuse('already-started');
  if (room.players.length < MIN_PLAYERS) return refuse('not-enough-players');
  const seated = shuffle(room.players); // Law 5.1.1
  const pool = room.advanced?.from;
  const factions = pool ? seated.map(() => UNDRAFTED) : seated.flatMap((p) => p.faction ?? []);
  if (factions.length < seated.length) return refuse('refused', 'faction-missing');
  const why = pool && whyNoDraft(pool, seated.length, room.hirelings);
  if (why) return refuse('refused', `draft-${why}`);
  if (!room.advanced && crowdIn(factions)) return refuse('refused', 'corners-taken');
  const session = startSession(setUp(factions, randomSeed(), tableOf(room)));
  return {
    ok: true,
    room: { ...room, session, players: room.players.map((p) => ({ ...p, seat: seated.indexOf(p) })) },
  };
}

export function askToRejoin(
  room: Room,
  viewer: Viewer,
  playerId: number,
  tokenHash: string,
  connected: ReadonlySet<number>,
  now: number,
): Outcome {
  if (room.readOnly) return refuse('refused', OLD_RULES);
  if (!room.session) return refuse('not-started');
  if (viewer.playerId !== null) return refuse('refused', 'already-playing');
  if (room.rejoins.some((r) => r.id === viewer.rejoinId)) return refuse('refused', 'already-asked');
  if (!room.players.some((p) => p.id === playerId && !p.computer)) return refuse('refused', 'no-such-player');
  if (room.rejoins.length >= MAX_REJOINS) return refuse('refused', 'too-many-rejoins');
  const id = room.nextRejoinId;
  const request = { id, playerId, tokenHash, barred: [playerId], expiresAt: now + REJOIN_EXPIRY_MS };
  const pointless = whyPointless(room, request, connected, now);
  if (pointless) return refuse('refused', pointless === 'returned' ? 'player-is-here' : pointless);
  return { ok: true, room: { ...room, rejoins: [...room.rejoins, request], nextRejoinId: id + 1 } };
}

export function cancelRejoin(room: Room, { rejoinId }: Viewer): Outcome {
  const request = room.rejoins.find((r) => r.id === rejoinId);
  return request
    ? { ok: true, ...endRejoins(room, [[request, 'cancelled']]) }
    : refuse('refused', 'no-rejoin');
}

function answerRejoin(
  room: Room,
  by: Player,
  id: number,
  approve: boolean,
  connected: ReadonlySet<number>,
  now: number,
): Outcome {
  const request = room.rejoins.find((r) => r.id === id && !r.barred.includes(by.id));
  const player = room.players.find((p) => p.id === request?.playerId);
  if (!request || !player || whyPointless(room, request, connected, now))
    return refuse('refused', 'no-rejoin');
  if (!approve) return { ok: true, ...endRejoins(room, [[request, 'declined']]) };

  const others = room.rejoins.filter((r) => r !== request && r.playerId === player.id);
  const next = endRejoins(room, [[request, 'approved'], ...others.map((r) => [r, 'returned'] as const)]);
  const { session, players, rejoins } = next.room;
  return {
    ok: true,
    ended: next.ended,
    room: {
      ...next.room,
      players: players.map((p) => (p === player ? { ...p, tokenHash: request.tokenHash } : p)),
      rejoins: rejoins.map((r) => ({ ...r, barred: [...r.barred, player.id] })),
      session:
        session && player.seat !== null && by.seat !== null
          ? logRejoin(session, player.seat, by.seat)
          : session,
    },
  };
}

/** Why nobody can agree to this request any more, or null if they can. */
function whyPointless(
  room: Room,
  request: Rejoin,
  connected: ReadonlySet<number>,
  now: number,
): 'game-over' | 'returned' | 'expired' | null {
  if (room.session?.state.winners.length) return 'game-over';
  if (connected.has(request.playerId)) return 'returned';
  return request.expiresAt <= now ? 'expired' : null;
}

export function endPointlessRejoins(room: Room, connected: ReadonlySet<number>, now: number) {
  return endRejoins(
    room,
    room.rejoins.flatMap((r) => {
      const why = whyPointless(room, r, connected, now);
      return why ? [[r, why] as const] : [];
    }),
  );
}

function endRejoins(room: Room, ends: (readonly [Rejoin, EndedRejoin['how']])[]) {
  return {
    room: { ...room, rejoins: room.rejoins.filter((r) => !ends.some(([end]) => end === r)) },
    ended: ends.map(([{ id, playerId }, how]) => ({ id, playerId, how })),
  };
}

/** Everything one viewer may see. Player fields are listed one by one, so that token hashes stay here. */
export function roomState(
  room: Room,
  viewer: Viewer,
  logFrom: number,
  connected: ReadonlySet<number>,
  now: number,
): RoomState {
  const { session } = room;
  // A player who was removed becomes a spectator.
  const you = room.players.find((p) => p.id === viewer.playerId);
  const seat = you?.seat ?? null;
  // The current rules may not be able to read an old game. Show what they can.
  const attempt = <T>(f: () => T, otherwise: T): T => {
    if (!room.readOnly) return f();
    try {
      return f();
    } catch {
      return otherwise;
    }
  };
  const view = session && attempt(() => viewFor(session.state, seat), null);
  const request = session && openRequest(session, now);
  const mine = room.rejoins.find((r) => r.id === viewer.rejoinId);
  const toAnswer = you ? room.rejoins.filter((r) => !r.barred.includes(you.id)) : [];
  const idle = idleQuestion(room);
  const goesOn = idle !== undefined && idle.seat === seat && room.declineAt?.decisionId === idle.id;
  const publicRejoin = ({ id, playerId }: Rejoin) => ({ id, playerId });
  return {
    type: 'state',
    code: room.code,
    status: !session ? 'lobby' : view?.winners.length ? 'finished' : 'playing',
    readOnly: room.readOnly,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      seat: p.seat,
      faction: factionOf(room, p),
      connected: p.computer ?? connected.has(p.id),
      ...(p.computer && { computer: true as const }),
    })),
    map: (session?.state.setup ?? tableOf(room)).map,
    deckId: (session?.state.setup ?? tableOf(room)).deck,
    ...landmarksOf(room),
    ...hirelingsOf(room),
    ...advancedOf(room),
    ...clockworkOf(room),
    boxes: room.boxes ?? null,
    you: you?.id ?? null,
    version: session?.version ?? 0,
    view,
    declinesAmbushes: you?.declinesAmbushes ?? false,
    ...(goesOn && { goesOn }),
    log: {
      from: logFrom,
      entries: session
        ? attempt(() => session.log.slice(logFrom).map((entry) => redactEntry(session, entry, seat)), [])
        : [],
    },
    undo: {
      mode: session && seat !== null && !room.readOnly ? undoStatus(session, seat).mode : 'none',
      request: request && { id: request.id, by: request.by, approvals: request.approvals },
    },
    rejoin: { mine: mine ? publicRejoin(mine) : null, toAnswer: toAnswer.map(publicRejoin) },
    next: room.next ?? null,
  };
}

/** An earlier position as this viewer could see it then. Null if the current rules can't read it. */
export function pastState(room: Room, viewer: Viewer, version: number, state: GameState): Past | null {
  const seat = room.players.find((p) => p.id === viewer.playerId)?.seat ?? null;
  try {
    return { type: 'past', version, view: { ...viewFor(state, seat), decisions: [] } };
  } catch (error) {
    if (room.readOnly) return null;
    throw error;
  }
}

function redactEntry({ state }: Session, entry: LogEntry, viewer: Seat | null): PublicLogEntry {
  if (!('events' in entry)) return entry;
  return { ...entry, events: entry.events.map((e) => redactEvent(state, e, viewer)) };
}
