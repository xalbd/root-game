import type { ClearingId, PublicEvent, Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { factionUi } from '../factions/index.ts';
import { undoneVersions } from './log.ts';
import { count, join, type Names, warriors } from './names.ts';

/* What the others did since your last turn, short enough to read in one look. The log has the details. */

export interface Recap {
  /** The number of the turn that it leads up to. */
  turn: number;
  /** You haven't had a turn before it. */
  isFirst: boolean;
  /** What you lost, or null. */
  losses: string | null;
  others: { seat: Seat; points: number; did: string[] }[];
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

export function recapFor(log: PublicLogEntry[], you: Seat, seats: Seat[], names: Names): Recap | null {
  const found = eventsBefore(log, you);
  if (!found) return null;
  const { turn, isFirst, events } = found;
  return {
    turn,
    isFirst,
    losses: lossesOf(events, you, names),
    others: seats
      .filter((seat) => seat !== you)
      .map((seat) => ({
        seat,
        points: events.reduce((n, e) => n + (e.type === 'scored' && e.seat === seat ? e.points : 0), 0),
        did: deedsOf(events, seat, you, names),
      })),
  };
}

function lossesOf(events: PublicEvent[], you: Seat, names: Names): string | null {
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
  return `You lost ${join(places)}.`;
}

function deedsOf(events: PublicEvent[], seat: Seat, you: Seat, names: Names): string[] {
  const where = (places: ClearingId[]) => join([...new Set(places)].map(names.shortClearing));
  const deeds: string[] = [];

  for (const e of events) {
    const notable = e.type === 'faction' && e.seat === seat && factionUi(e.faction).notable?.(e.event);
    if (notable) deeds.push(notable);
  }

  const battles = events.flatMap((e) => (e.type === 'battleStarted' && e.attacker === seat ? [e] : []));
  for (const [defender, fought] of Map.groupBy(battles, (b) => b.defender)) {
    const whom = defender === you ? 'you' : names.seat(defender);
    deeds.push(`Attacked ${whom} in ${where(fought.map((b) => b.at))}`);
  }

  const placed = events.flatMap((e) => (e.type === 'piecesPlaced' && e.seat === seat ? [e] : []));
  for (const same of Map.groupBy(
    placed.filter((p) => p.kind !== 'warrior'),
    (p) => p.name,
  ).values()) {
    const [first] = same as [(typeof same)[number]];
    const all = names.pieces({ ...first, count: same.reduce((n, p) => n + p.count, 0) });
    deeds.push(`Placed ${all} in ${where(same.map((p) => p.at))}`);
  }
  const recruits = placed.filter((p) => p.kind === 'warrior');
  if (recruits.length > 0)
    deeds.push(
      `Placed ${warriors(recruits.reduce((n, p) => n + p.count, 0))} in ${where(recruits.map((p) => p.at))}`,
    );

  const reached = events.flatMap((e) =>
    e.type === 'piecesMoved' && e.actor === seat && e.to.at === 'clearing' ? [e.to.clearing] : [],
  );
  if (reached.length > 0) deeds.push(`Moved to ${where(reached)}`);

  const crafted = events.flatMap((e) => (e.type === 'cardCrafted' && e.seat === seat ? [e.card] : []));
  if (crafted.length > 0) deeds.push(`Crafted ${join(crafted.map(names.card))}`);
  return deeds;
}

/** "+3 points", "−1 point" */
export const pointsText = (points: number) =>
  points === 0 ? 'no points' : `${points > 0 ? '+' : '−'}${count(Math.abs(points), 'point')}`;
