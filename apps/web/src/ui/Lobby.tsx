import {
  clashIn,
  crowdIn,
  draftFrom,
  EXPANSIONS,
  isFactionIn,
  MAPS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  OFFERED_FACTIONS,
  playsLike,
  reachCheck,
  reachOf,
  rules,
  SECONDS,
  whyNoDraft,
} from '@root/engine';
import type { RoomState } from '@root/protocol';
import { type SubmitEvent, useState } from 'react';
import { factionUi } from '../factions/index.ts';
import { joinRoom } from '../lib/api.ts';
import { joinOr, join as list } from '../lib/names.ts';
import { notify, reconnect, send, useRoom, watch } from '../lib/store.ts';
import { saveToken } from '../lib/token.ts';
import { BoardTitle } from './BoardHeads.tsx';
import { boardColor } from './boardColor.ts';
import { ClockworkChoice } from './ClockworkChoice.tsx';
import { Boxes, EditionOrAll } from './EditionChoice.tsx';
import { HowToPlay, HowToPlayButton } from './HowToPlay.tsx';
import { LawRef } from './LawRef.tsx';
import { PersonalLink, RoomLink } from './Links.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { Portrait } from './Portrait.tsx';
import { canRejoin, RejoinChoices, RejoinWaiting } from './Rejoin.tsx';
import { ConnectionStatus, Notice } from './Status.tsx';
import { TableChoice } from './TableChoice.tsx';
import { WoodenIcon } from './Wooden.tsx';

/** Everybody plays a different faction, so there are no more seats than factions to choose from. */
const SEATS = Math.min(MAX_PLAYERS, OFFERED_FACTIONS.length);

export function Lobby({ room }: { room: RoomState }) {
  const joined = room.you !== null;
  const watching = useRoom((s) => s.watching);
  const isOpen = room.status === 'lobby' && !room.readOnly;
  const isPacked = isPackedIn(room);
  return (
    <main
      className={`before-game mx-auto flex flex-col gap-3 p-4 lg:min-h-dvh lg:justify-center lg:gap-5 ${
        isOpen ? 'max-w-xl lg:max-w-6xl xl:max-w-[88rem] lg:flex-row lg:items-start lg:py-3' : 'max-w-xl'
      }`}
    >
      {/* One column on a phone, with the factions in the middle of it. Not a grid, or the notice couldn't stay in sight. */}
      <div
        className={`contents ${isOpen ? `lg:flex lg:w-88 lg:shrink-0 lg:flex-col lg:gap-3 ${isPacked ? 'xl:w-76' : ''}` : ''}`}
      >
        {/* On one line whatever the code, or the ping would move what is below. Only "Try now" needs a second one. */}
        <header className="note flex items-baseline justify-between gap-2 px-4 py-2 has-[button]:flex-wrap">
          <h1 className="text-xl font-bold whitespace-nowrap">
            Room <span className="tracking-wider">{room.code}</span>
          </h1>
          <ConnectionStatus />
        </header>
        <Notice />
        {room.rejoin.mine && <RejoinWaiting room={room} request={room.rejoin.mine} />}
        {!joined && (room.view || !room.readOnly) && <Welcome room={room} watching={watching} />}
        <Players room={room} />
        {isOpen && <TableChoice room={room} />}
        {isOpen && joined && <Start room={room} />}
        {room.status !== 'lobby' && !room.view && (
          <p className="note p-4 font-medium">The board can't be shown either.</p>
        )}
        <section className="note order-3 grid gap-4 p-4">
          <RoomLink code={room.code} />
          {joined && <PersonalLink code={room.code} />}
        </section>
      </div>
      {isOpen && <Factions room={room} />}
    </main>
  );
}

function Welcome({ room, watching }: { room: RoomState; watching: boolean }) {
  if (room.status !== 'lobby') {
    return (
      <section className="note grid gap-3 p-4">
        <h2 className="text-lg font-semibold">
          {room.status === 'finished' ? 'This game is over' : 'This game has already started'}
        </h2>
        {canRejoin(room) && <RejoinChoices room={room} />}
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          {room.rejoin.mine ? 'You can watch in the meantime.' : 'Not one of the players?'}
          <button type="button" className="btn" onClick={watch}>
            Just watch
          </button>
        </p>
      </section>
    );
  }
  const full = room.players.length >= SEATS;
  return (
    <section className="note grid gap-3 p-4">
      <h2 className="text-lg font-semibold">
        {watching ? 'You are watching' : full ? 'All seats are taken' : 'Join this game'}
      </h2>
      {watching && <p className="text-sm text-muted">The game will appear here when it starts.</p>}
      {!full && <JoinForm code={room.code} />}
      {!watching && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          Don't want to play?
          <button type="button" className="btn" onClick={watch}>
            Just watch
          </button>
        </p>
      )}
    </section>
  );
}

function JoinForm({ code }: { code: string }) {
  const [name, setName] = useState('');
  const [joining, setJoining] = useState(false);

  async function join(e: SubmitEvent) {
    e.preventDefault();
    setJoining(true);
    try {
      const { token } = await joinRoom(code, { name: name.trim() });
      saveToken(code, token);
      reconnect();
    } catch (error) {
      notify((error as Error).message);
      setJoining(false);
    }
  }
  return (
    <form onSubmit={join} className="grid gap-1.5">
      <label htmlFor="name" className="text-sm font-medium">
        Your name, shown to everyone
      </label>
      <div className="flex gap-2">
        <input
          id="name"
          className="field"
          maxLength={20}
          autoComplete="nickname"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn btn-main min-h-11!" disabled={joining || !name.trim()}>
          {joining ? 'Joining…' : 'Join'}
        </button>
      </div>
    </form>
  );
}

function Players({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const isOpen = room.status === 'lobby' && !room.readOnly;
  const canRemove = (p: RoomState['players'][number]) =>
    room.you !== null && isOpen && (p.id === room.you || p.computer || !p.connected);
  // So that the button to start stays in sight.
  const isLong = room.players.length > 4;
  return (
    <section className={`note grid px-4 ${isLong ? 'gap-1 py-2.5' : 'gap-2 py-4'}`}>
      <h2 className="text-lg font-semibold">
        Players ({room.players.length} of {SEATS})
      </h2>
      {room.players.length === 0 && <p className="text-sm text-muted">Nobody has joined yet.</p>}
      <ul className="divide-y divide-line">
        {room.players.map((p) => (
          <li key={p.id} className={`flex items-center justify-between gap-3 ${isLong ? 'py-0.5' : 'py-2'}`}>
            <span className="flex items-center gap-2">
              {p.faction ? (
                <PlayerMark faction={p.faction} />
              ) : (
                <span aria-hidden="true" className="size-8 rounded-full border-2 border-dashed border-edge" />
              )}
              <span className={`leading-tight ${isLong ? 'text-sm' : ''}`}>
                <strong className="font-medium">
                  {p.name}
                  {p.id === room.you && ' (you)'}
                </strong>
                <br />
                <span className={`text-muted ${isLong ? 'text-xs' : 'text-sm'}`}>
                  {p.faction
                    ? factionUi(p.faction).name
                    : room.advanced?.from
                      ? 'Drafts a faction'
                      : 'No faction yet'}
                </span>
              </span>
            </span>
            <span className="flex items-center gap-3 text-sm text-muted">
              {!p.computer && (p.connected ? 'Here' : 'Away')}
              {canRemove(p) && (
                <button
                  type="button"
                  className="btn"
                  disabled={busy || status !== 'live'}
                  aria-label={p.id === room.you ? 'Leave this game' : `Remove ${p.name}`}
                  onClick={() => send({ type: 'removePlayer', playerId: p.id })}
                >
                  {p.id === room.you ? 'Leave' : 'Remove'}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {/* Otherwise there is a button on each faction. */}
      {room.you !== null && isOpen && room.advanced?.from && room.players.length < SEATS && (
        <button
          type="button"
          className="btn justify-self-start"
          disabled={busy || status !== 'live'}
          onClick={() => send({ type: 'addComputer', faction: null })}
        >
          Add a bot
        </button>
      )}
    </section>
  );
}

/** Those that can be chosen in this room. */
const factionsIn = ({ boxes }: RoomState) =>
  [...OFFERED_FACTIONS, ...SECONDS].filter((id) => isFactionIn(boxes, id));
/** With more than two rows of factions, there is only room for the faces beside their names and for how hard they are. */
const isCrowdedIn = (room: RoomState) => factionsIn(room).length > 7;
/** With more than three rows of four, a wide window has five in a row, and the figure takes the place of the faces. */
const isPackedIn = (room: RoomState) => factionsIn(room).length > 11;

/** Everyone can read about the factions. Players choose one, and can change their mind until the start. */
function Factions({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const isCrowded = isCrowdedIn(room);
  const isPacked = isPackedIn(room);
  const me = room.players.find((p) => p.id === room.you);
  const choose = (faction: string | null) => send({ type: 'chooseFaction', faction });
  return (
    <section
      aria-labelledby="factions"
      className="order-1 grid min-w-0 flex-1 gap-3 lg:order-first lg:gap-2.5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="factions" className="font-heading text-2xl leading-none text-on-wood">
          {me && !me.faction && !room.advanced?.from ? 'Choose your faction' : 'Factions'}
        </h2>
        <div className="flex items-center gap-3">
          <EditionOrAll room={room} />
          <HowToPlayButton />
        </div>
      </div>
      <Boxes room={room} />
      <HowToPlay factions={OFFERED_FACTIONS} map={MAPS.find((m) => m.id === room.map)} />
      <ul className={`grid gap-3 lg:grid-cols-3 ${isPacked ? 'xl:grid-cols-5 xl:gap-2' : 'xl:grid-cols-4'}`}>
        {factionsIn(room).map((id) => {
          const { name, intro } = factionUi(id);
          const owner = room.players.find((p) => p.faction === id);
          const isMine = owner !== undefined && owner.id === room.you;
          const taken = (players: RoomState['players']) => players.flatMap((p) => p.faction ?? []);
          // Whoever plays the one may change to the other.
          const clash = owner ? null : clashIn([...taken(room.players.filter((p) => p !== me)), id]);
          const pool = room.advanced?.from;
          const first = playsLike(id);
          /** Without the first one, there is no second (Law 9.7). */
          const isEarly = (players: RoomState['players']) => first !== id && !taken(players).includes(first);
          const waitsFor =
            !pool && !clash && !owner && isEarly(room.players.filter((p) => p !== me)) ? first : null;
          const clashesWithBot = clashIn([...taken(room.players), id]) !== null;
          return (
            <li
              key={id}
              className={`faction-board grid min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-2 rounded-lg p-2 shadow-lg ${
                isMine ? 'outline-4 outline-offset-2 outline-on-wood' : ''
              }`}
              style={boardColor({ faction: id })}
            >
              <BoardTitle faction={id} name={name} as="h3" narrow isLow={isCrowded} isPacked={isPacked} />
              <div
                className={`parchment grid content-between rounded-sm ${isCrowded ? 'gap-1 px-3 py-2' : 'gap-2 p-3'}`}
              >
                <div className={`grid ${isCrowded ? 'gap-0.5' : 'gap-2'}`}>
                  <div className="flex items-center gap-3">
                    {!isCrowded && <Portrait faction={id} className="size-20 shrink-0" />}
                    <p className="text-sm leading-snug font-semibold">
                      {isCrowded ? intro?.difficulty.split(':')[0] : intro?.difficulty}
                    </p>
                  </div>
                  <p className="text-sm leading-snug">{intro?.style}</p>
                </div>
                <div className="flex min-h-9 flex-wrap items-center justify-end gap-2">
                  <WoodenIcon faction={id} className={`mr-auto size-9 ${isPacked ? 'xl:hidden' : ''}`} />
                  {owner && (
                    <p className="flex-1 text-sm font-medium">
                      {isMine ? 'You play this' : `${owner.name} plays this`}
                    </p>
                  )}
                  {waitsFor && (
                    // On a line of its own, above the button.
                    <p className="order-first basis-full text-sm leading-snug font-medium">
                      Once somebody else plays the {factionUi(waitsFor).name}. <LawRef rule="9.7" />
                    </p>
                  )}
                  {pool && !pool.includes(id) && (
                    <p className="flex-1 text-sm font-medium">Not in the draft</p>
                  )}
                  {clash && (
                    <p className="flex-1 text-sm leading-snug font-medium">
                      Not in the same game as the{' '}
                      {list(clash.factions.filter((x) => x !== id).map((x) => factionUi(x).name))}.{' '}
                      <LawRef rule={clash.law} />
                    </p>
                  )}
                  {me &&
                    !pool &&
                    !owner &&
                    !clashesWithBot &&
                    !isEarly(room.players) &&
                    room.players.length < SEATS && (
                      <button
                        type="button"
                        className="btn"
                        aria-label={`Add a bot as ${name}`}
                        disabled={busy || status !== 'live'}
                        onClick={() => send({ type: 'addComputer', faction: id })}
                      >
                        Add a bot
                      </button>
                    )}
                  {me?.faction && owner?.computer && (
                    <button
                      type="button"
                      className="btn"
                      aria-label={`Swap factions with ${owner.name}`}
                      disabled={busy || status !== 'live'}
                      onClick={() => choose(id)}
                    >
                      Swap
                    </button>
                  )}
                  {me && !pool && (isMine || !(owner || clash || waitsFor)) && (
                    <button
                      type="button"
                      className={`btn ${isMine ? '' : 'btn-main'}`}
                      aria-label={isMine ? `Give up ${name}` : `Play ${name}`}
                      disabled={busy || status !== 'live'}
                      onClick={() => choose(isMine ? null : id)}
                    >
                      {isMine ? 'Give up' : 'Play'}
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
        <ClockworkChoice room={room} seats={SEATS} />
      </ul>
    </section>
  );
}

const NO_DRAFT = {
  clash: "Two of the factions that can be dealt can't be in the same game. Take one of them out.",
  'too-few': 'Too few factions can be dealt for this many players. Put more of them in, or add an expansion.',
  'no-militants': 'Put a militant faction in, one with a sword on its card.',
};

/** Law 19.8.2.1. */
function noDraftForTwo({ boxes }: RoomState) {
  const more = EXPANSIONS.filter(
    (x) => boxes && !boxes.includes(x.id) && x.factions.some((id) => rules.factions[id]?.isMilitant),
  ).map((x) => x.name);
  const add = more.length > 0 ? `Add ${joinOr(more)}, or a third player.` : 'Put more of them in.';
  return `Two players are dealt only militant factions, and that takes three. ${add}`;
}

function Start({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const pool = room.advanced?.from;
  const undecided = pool ? [] : room.players.filter((p) => !p.faction);
  const chosen = room.players.flatMap((p) => p.faction ?? []);
  const isFull = room.players.length >= MIN_PLAYERS && undecided.length === 0;
  const crowd = room.advanced ? null : crowdIn(chosen);
  const noDraft = isFull && pool ? whyNoDraft(pool, room.players.length, room.hirelings) : null;
  /** As many as can be in one game. */
  const isShort = !pool && undecided.length > 0 && draftFrom(room.boxes).length < room.players.length;
  const isReady = isFull && !crowd && !noDraft;
  const text = noDraft
    ? noDraft === 'too-few' && room.players.length === 2
      ? noDraftForTwo(room)
      : NO_DRAFT[noDraft]
    : room.players.length < MIN_PLAYERS
      ? 'You need someone to play against. Share the link, or let a bot play a faction.'
      : isShort
        ? 'There are fewer factions than players. Add an expansion.'
        : undecided.length > 0
          ? `Waiting for ${list(undecided.map((p) => p.name))} to choose a faction.`
          : crowd
            ? 'Change one of the factions that start in a corner to start the game.'
            : 'Nobody can join after the start. Turn order is random.';
  return (
    <section className="order-2 grid gap-1.5">
      {crowd && <CrowdedCorners factions={crowd} />}
      {isReady && !pool && <ReachWarning factions={chosen} />}
      <button
        type="button"
        className="btn btn-main min-h-12! text-base shadow-lg"
        disabled={!isReady || busy || status !== 'live'}
        onClick={() => send({ type: 'start' })}
      >
        Start the game
      </button>
      <p className="text-center text-sm text-on-wood">{text}</p>
    </section>
  );
}

/** Law 5: then there aren't enough corners on the map. */
function CrowdedCorners({ factions }: { factions: string[] }) {
  return (
    <p role="status" className="rounded-lg border-2 border-ink bg-panel px-4 py-2 text-sm">
      <strong className="font-semibold">
        {factions.length} of these factions start in a corner, but the map has only four.
      </strong>{' '}
      They are {list(factions.map((id) => `the ${factionUi(id).name}`))}. <LawRef rule="5" />
    </p>
  );
}

/** Law 5.2 advises against some mixes of factions, but leaves it to the players. */
function ReachWarning({ factions }: { factions: string[] }) {
  const { total, needed, enough } = reachCheck(factions);
  if (enough) return null;
  return (
    <p role="status" className="rounded-lg border-2 border-ink bg-panel px-4 py-2 text-sm">
      <strong className="font-semibold">These factions may not meet often enough for a lively game.</strong>{' '}
      Their reach adds up to {total} (
      {factions.map((id) => `${factionUi(id).name} ${reachOf(id, factions)}`).join(', ')}), and the rules
      advise at least {needed} for {factions.length} players. You can still start. <LawRef rule="5.2" />
    </p>
  );
}
