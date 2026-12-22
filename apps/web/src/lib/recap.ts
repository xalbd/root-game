import type { ClearingId, MovedGroup, PieceGroup, PublicEvent, Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { factionUi } from '../factions/index.ts';
import { undoneVersions } from './log.ts';
import { count, join, type Names, warriors } from './names.ts';

/* What the others did since your last turn, short enough to read in one look. The log has the details. */

/** `places` are the clearings that the text names. */
export interface Told {
  text: string;
  places: ClearingId[];
}
export interface Recap {
  /** The number of the turn that it leads up to. */
  turn: number;
  /** You haven't had a turn before it. */
  isFirst: boolean;
  /** What you lost, or null. */
  losses: Told | null;
  others: { seat: Seat; points: number; did: Told[] }[];
}

/** Everything between your last turn and the one that has just begun. Null outside your turn, or with nothing to tell. */
function eventsBefore(
  log: PublicLogEntry[],
  you: Seat,
): { turn: number; isFirst: boolean; events: PublicEvent[] } | null {
  const undone = undoneVersions(log);
  const events = log.flatMap((e) => ('events' in e && !undone.has(e.version) ? e.events : []));
  const turns = events.flatMap((e, at) => (e.type === 'turnStarted' ? [{ ...e, at }] : []));
  const now = turns.at(-1);
  if (now?.seat !== you) return null;
  const last = turns.slice(0, -1).findLastIndex((t) => t.seat === you);
  // Before your first turn, the others have had theirs too.
  const from = turns[last + 1];
  return from && from !== now
    ? { turn: now.number, isFirst: last < 0, events: events.slice(from.at, now.at) }
    : null;
}

/** Pieces of one kind that there are more or fewer of in a clearing than at the end of your last turn. */
export interface Change {
  seat: Seat;
  kind: 'warrior' | 'building' | 'token';
  name: string;
  count: number;
}
export type Changes = ReadonlyMap<ClearingId, Change[]>;
const KINDS: Change['kind'][] = ['warrior', 'building', 'token'];

/** What to mark on the map at the start of your turn, your own pieces first. Null as soon as you have done something. */
export function changesFor(log: PublicLogEntry[], you: Seat): Changes | null {
  const found = eventsBefore(log, you);
  if (!found) return null;
  const undone = undoneVersions(log);
  const began = log.findLastIndex((e) => 'events' in e && e.events.some((x) => x.type === 'turnStarted'));
  if (log.slice(began + 1).some((e) => e.type === 'step' && e.seat === you && !undone.has(e.version)))
    return null;
  const net = new Map<ClearingId, Map<string, Change>>();
  const add = (
    at: ClearingId,
    { seat, kind, name = kind, count }: PieceGroup | (MovedGroup & { name?: undefined }),
    sign: 1 | -1,
  ) => {
    if (kind === 'pawn') return; // it says where it is by itself
    const here = net.get(at) ?? new Map<string, Change>();
    const key = `${seat}:${name}`;
    const before = here.get(key)?.count ?? 0;
    net.set(at, here.set(key, { seat, kind, name, count: before + sign * count }));
  };
  for (const e of found.events) {
    if (e.type === 'piecesPlaced') add(e.at, e, 1);
    if (e.type === 'piecesRemoved') for (const p of e.pieces) add(p.at, p, -1);
    if (e.type !== 'piecesMoved') continue;
    for (const moved of e.pieces) {
      if (e.from.at === 'clearing') add(e.from.clearing, moved, -1);
      if (e.to.at === 'clearing') add(e.to.clearing, moved, 1);
    }
  }
  return new Map(
    [...net].flatMap(([at, here]) => {
      const changed = [...here.values()].filter(({ count }) => count !== 0);
      changed.sort(
        (a, b) =>
          Number(b.seat === you) - Number(a.seat === you) || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind),
      );
      return changed.length > 0 ? [[at, changed] as const] : [];
    }),
  );
}

export function recapFor(log: PublicLogEntry[], you: Seat, seats: Seat[], names: Names): Recap | null {
  const found = eventsBefore(log, you);
  if (!found) return null;
  const { turn, isFirst, events } = found;
  return {
    turn,
    isFirst,
    losses: lossesOf(events, you, names),
    others: seats
      // Before your first turn, whoever comes after you hasn't had one either.
      .filter((seat) => seat !== you && events.some((e) => e.type === 'turnStarted' && e.seat === seat))
      .map((seat) => ({
        seat,
        points: events.reduce((n, e) => n + (e.type === 'scored' && e.seat === seat ? e.points : 0), 0),
        did: deedsOf(events, seat, you, names),
      })),
  };
}

const unique = <T>(all: T[]): T[] => [...new Set(all)];

function lossesOf(events: PublicEvent[], you: Seat, names: Names): Told | null {
  const lost = events
    .flatMap((e) => (e.type === 'piecesRemoved' && e.cause !== 'cost' ? e.pieces : []))
    .filter((p) => p.seat === you);
  if (lost.length === 0) return null;
  const places = [...Map.groupBy(lost, (p) => p.at)].map(([at, here]) => {
    const kinds = [...Map.groupBy(here, (p) => p.name).values()].map((same) => {
      const [first] = same as [(typeof same)[number]];
      return names.pieces({ ...first, count: same.reduce((n, p) => n + p.count, 0) });
    });
    return `${join(kinds)} in ${names.shortClearing(at)}`;
  });
  return { text: `You lost ${join(places)}.`, places: unique(lost.map((p) => p.at)) };
}

function deedsOf(events: PublicEvent[], seat: Seat, you: Seat, names: Names): Told[] {
  const deeds: Told[] = [];
  const tell = (text: string, places: ClearingId[] = []) => {
    const all = unique(places);
    deeds.push({
      text: all.length > 0 ? `${text} ${join(all.map(names.shortClearing))}` : text,
      places: all,
    });
  };

  for (const e of events) {
    const notable = e.type === 'faction' && e.seat === seat && factionUi(e.faction).notable?.(e.event);
    if (notable) tell(notable);
  }

  const battles = events.flatMap((e) => (e.type === 'battleStarted' && e.attacker === seat ? [e] : []));
  for (const [defender, fought] of Map.groupBy(battles, (b) => b.defender)) {
    const whom = defender === you ? 'you' : names.seat(defender);
    tell(
      `Attacked ${whom} in`,
      fought.map((b) => b.at),
    );
  }

  const placed = events.flatMap((e) => (e.type === 'piecesPlaced' && e.seat === seat ? [e] : []));
  for (const same of Map.groupBy(
    placed.filter((p) => p.kind !== 'warrior'),
    (p) => p.name,
  ).values()) {
    const [first] = same as [(typeof same)[number]];
    const all = names.pieces({ ...first, count: same.reduce((n, p) => n + p.count, 0) });
    tell(
      `Placed ${all} in`,
      same.map((p) => p.at),
    );
  }
  const recruits = placed.filter((p) => p.kind === 'warrior');
  if (recruits.length > 0)
    tell(
      `Placed ${warriors(recruits.reduce((n, p) => n + p.count, 0))} in`,
      recruits.map((p) => p.at),
    );

  const reached = events.flatMap((e) =>
    e.type === 'piecesMoved' && e.actor === seat && e.to.at === 'clearing' ? [e.to.clearing] : [],
  );
  if (reached.length > 0) tell('Moved to', reached);

  const crafted = events.flatMap((e) => (e.type === 'cardCrafted' && e.seat === seat ? [e.card] : []));
  if (crafted.length > 0) tell(`Crafted ${join(crafted.map(names.card))}`);
  return deeds;
}

/** "+3 points", "−1 point" */
export const pointsText = (points: number) =>
  points === 0 ? 'no points' : `${points > 0 ? '+' : '−'}${count(Math.abs(points), 'point')}`;
