import type { ClearingId, Item, MovedGroup, PieceGroup, PublicEvent, Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { factionUi } from '../factions/index.ts';
import { undoneVersions } from './log.ts';
import { count, itemsInText, join, type Names, warriors } from './names.ts';

/* What the others did since your last turn, short enough to read in one look. The log has the details. */

type RemovedGroup = Extract<PublicEvent, { type: 'piecesRemoved' }>['pieces'][number];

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
  /** What you lost, and what each of the others did to you. */
  toYou: Told[];
  /** `points` says what they were for. */
  /** In the order in which they had their turns. */
  others: { seat: Seat; points: string; did: Told[]; wasIdle: boolean }[];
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
  const add = (at: ClearingId, { seat, kind, name = kind, count }: PieceGroup | MovedGroup, sign: 1 | -1) => {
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
  const began = (seat: Seat) => events.findIndex((e) => e.type === 'turnStarted' && e.seat === seat);
  const others = seats
    // Before your first turn, whoever comes after you hasn't had one either.
    .filter((seat) => seat !== you && began(seat) >= 0)
    .sort((a, b) => began(a) - began(b))
    .map((seat) => ({ seat, points: pointsOf(events, seat), deeds: deedsOf(events, seat, you, names) }));
  return {
    turn,
    isFirst,
    toYou: [
      // It often costs the most, and nothing else explains it.
      ...removalsOf(events, you, names),
      ...lossesOf(events, you, names),
      ...attacksOn(others, names),
      ...others.flatMap(({ seat, deeds }) =>
        deeds.toYou.map(({ text, places }) => ({
          text: `${names.seat(seat)} ${text.charAt(0).toLowerCase()}${text.slice(1)}.`,
          places,
        })),
      ),
    ],
    others: others.map(({ seat, points, deeds: { attacks, toYou, rest } }) => ({
      seat,
      points,
      did: rest,
      wasIdle: attacks.length + toYou.length + rest.length === 0,
    })),
  };
}

/** All in one sentence: "Bob attacked you in Fox 1, and Eve in Fox 8." */
function attacksOn(others: { seat: Seat; deeds: Deeds }[], names: Names): Told[] {
  const by = others.filter(({ deeds }) => deeds.attacks.length > 0);
  if (by.length === 0) return [];
  const parts = by.map(
    ({ seat, deeds }, i) =>
      `${names.seat(seat)}${i === 0 ? ' attacked you' : ''} in ${join(deeds.attacks.map(names.shortClearing))}`,
  );
  return [{ text: `${joinParts(parts)}.`, places: unique(by.flatMap(({ deeds }) => deeds.attacks)) }];
}
/** Each part may have an "and" of its own, so a comma comes before the last one too. */
const joinParts = (parts: string[]) =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}`;

const unique = <T>(all: T[]): T[] => [...new Set(all)];

function lossesOf(events: PublicEvent[], you: Seat, names: Names): Told[] {
  const damaged = events.reduce(
    (n, e) => n + (e.type === 'itemsChanged' && e.damaged && e.seat === you ? e.ids.length : 0),
    0,
  );
  const items = damaged > 0 ? [{ text: `${count(damaged, 'item')} of yours got damaged.`, places: [] }] : [];
  const lost = events.flatMap((e) =>
    e.type === 'piecesRemoved' && e.cause !== 'cost'
      ? e.pieces.filter((p) => p.seat === you && (e.cause === 'battle' || p.by === you))
      : [],
  );
  return lost.length === 0
    ? items
    : [{ text: `You lost ${piecesText(lost, names)}.`, places: unique(lost.map((p) => p.at)) }, ...items];
}

/** What the others removed outside of battles: "Fay's Favor of the Mice (Mouse) cost you 3 warriors in Mouse 5." */
function removalsOf(events: PublicEvent[], you: Seat, names: Names): Told[] {
  // What was used comes just before what it does: a card, or a name such as "Strike".
  let used: { seat: Seat; what: string } | null = null;
  const removed: { by: string; pieces: RemovedGroup[] }[] = [];
  for (const e of events) {
    if (e.type === 'cardCrafted') used = { seat: e.seat, what: names.card(e.card) };
    else if (e.type === 'named') used = { seat: e.seat, what: e.name };
    else if (['turnStarted', 'phaseStarted', 'battleStarted', 'piecesMoved'].includes(e.type)) used = null;
    if (e.type !== 'piecesRemoved' || e.cause !== 'effect') continue;
    const source = used;
    used = null;
    const mine = e.pieces.filter((p) => p.seat === you && p.by !== you);
    for (const [by, pieces] of Map.groupBy(mine, (p) => p.by)) {
      const did = source?.seat === by ? `'s ${source.what} cost you` : ' removed pieces of yours:';
      removed.push({ by: `${names.seat(by)}${did}`, pieces });
    }
  }
  return [...Map.groupBy(removed, (r) => r.by)].map(([by, all]) => {
    const pieces = all.flatMap((r) => r.pieces);
    return {
      text: `${by} ${piecesText(pieces, names)}.`,
      places: unique(pieces.map((p) => p.at)),
    };
  });
}

/** By kind, because the map shows how many there were in each place: "a sawmill in Fox 1 and 4 warriors in Fox 1 and Mouse 5" */
function piecesText(pieces: RemovedGroup[], names: Names): string {
  const kinds = [...Map.groupBy(pieces, (p) => p.name).values()]
    .map((same) => {
      const [first] = same as [RemovedGroup];
      const places = unique(same.map((p) => p.at));
      return {
        ...first,
        count: same.reduce((n, p) => n + p.count, 0),
        where: join(places.map(names.shortClearing)),
      };
    })
    .sort((a, b) => Number(a.kind === 'warrior') - Number(b.kind === 'warrior'));
  const parts = [...Map.groupBy(kinds, (k) => k.where)].map(
    ([where, same]) => `${join(same.map(names.pieces))} in ${where}`,
  );
  return parts.length === 2 && !parts[0]?.includes(' and ') ? parts.join(' and ') : joinParts(parts);
}

/** `attacks` are the clearings where they attacked you. */
type Deeds = { attacks: ClearingId[]; toYou: Told[]; rest: Told[] };
function deedsOf(events: PublicEvent[], seat: Seat, you: Seat, names: Names): Deeds {
  const deeds: Deeds = { attacks: [], toYou: [], rest: [] };
  const tell = (text: string, places: ClearingId[] = [], isToYou = false) => {
    const all = unique(places);
    deeds[isToYou ? 'toYou' : 'rest'].push({
      text: all.length > 0 ? `${text} ${join(all.map(names.shortClearing))}` : text,
      places: all,
    });
  };

  for (const e of events) {
    const notable = e.type === 'faction' && e.seat === seat && factionUi(e.faction).notable?.(e.event);
    if (notable) tell(notable);
  }

  const attacked: Told[] = [];
  const battles = events.flatMap((e) => (e.type === 'battleStarted' && e.attacker === seat ? [e] : []));
  for (const [defender, fought] of Map.groupBy(battles, (b) => b.defender)) {
    const places = unique(fought.map((b) => b.at));
    if (defender === you) deeds.attacks = places;
    else
      attacked.push({ text: `${names.seat(defender)} in ${join(places.map(names.shortClearing))}`, places });
  }
  if (attacked.length > 0)
    deeds.rest.push({
      text: `Attacked ${joinParts(attacked.map((a) => a.text))}`,
      places: unique(attacked.flatMap((a) => a.places)),
    });

  const placed = events.flatMap((e) => (e.type === 'piecesPlaced' && e.seat === seat ? [e] : []));
  // Buildings before wood and the like.
  const others = placed.filter((p) => p.name !== 'warrior');
  others.sort((a, b) => Number(b.kind === 'building') - Number(a.kind === 'building'));
  for (const same of Map.groupBy(others, (p) => p.name).values()) {
    const [first] = same as [(typeof same)[number]];
    const all = names.pieces({ ...first, count: same.reduce((n, p) => n + p.count, 0) });
    tell(
      `Placed ${all} in`,
      same.map((p) => p.at),
    );
  }
  const recruits = placed.filter((p) => p.name === 'warrior');
  if (recruits.length > 0)
    tell(
      `Placed ${warriors(recruits.reduce((n, p) => n + p.count, 0))} in`,
      recruits.map((p) => p.at),
    );

  const reached = events.flatMap((e) =>
    // A relic that is dug up comes by itself (Law 15.5.2.2.1).
    e.type === 'piecesMoved' &&
    e.actor === seat &&
    e.to.at === 'clearing' &&
    e.pieces.some((p) => p.kind !== 'token')
      ? [e.to.clearing]
      : [],
  );
  if (reached.length > 0) tell('Moved to', reached);

  for (const { text, isToYou } of tradesOf(events, seat, you, names)) tell(text, [], isToYou);

  const crafted = events.flatMap((e) => (e.type === 'cardCrafted' && e.seat === seat ? [e.card] : []));
  if (crafted.length > 0) tell(`Crafted ${join(crafted.map(names.card))}`);
  return deeds;
}

/** Cards and items that went from one player to another on this player's turn, such as "Gave you Root Tea". */
function tradesOf(
  events: PublicEvent[],
  seat: Seat,
  you: Seat,
  names: Names,
): { text: string; isToYou: boolean }[] {
  const trades: { way: string; what: string | null; item?: Item; isToYou: boolean }[] = [];
  let turn: Seat | null = null;
  const add = (from: Seat, to: Seat, what: string | null, item?: Item) => {
    if (turn !== seat || from === to || (from !== seat && to !== seat)) return;
    const other = from === seat ? to : from;
    const whom = other === you ? 'you' : names.seat(other);
    trades.push({
      way: from === seat ? `Gave ${whom} #` : `Took # from ${whom}`,
      what,
      ...(item && { item }),
      isToYou: other === you,
    });
  };
  for (const e of events) {
    if (e.type === 'turnStarted') turn = e.seat;
    if (e.type === 'cardMoved' && e.from.zone === 'hand' && e.to.zone === 'hand')
      add(e.from.seat, e.to.seat, e.card === null ? null : names.card(e.card));
    if (e.type === 'itemMoved' && e.from.zone === 'seat' && e.to.zone === 'seat')
      add(e.from.seat, e.to.seat, null, e.item.item);
  }
  return [...Map.groupBy(trades, (t) => t.way)].map(([way, same]) => {
    const known = same.flatMap(({ what }) => what ?? []);
    const items = same.flatMap(({ item }) => item ?? []);
    const hidden = same.length - known.length - items.length;
    const text = way.replace(
      '#',
      join([
        ...(hidden > 0 ? [hidden === 1 ? 'a card' : `${hidden} cards`] : []),
        ...known,
        ...itemsInText(items),
      ]),
    );
    return { text, isToYou: same.some((t) => t.isToYou) };
  });
}

/** "+3 points for completing a quest", "+4 points: 3 for building a sawmill, 1 for crafting an item" */
function pointsOf(events: PublicEvent[], seat: Seat): string {
  const scored = events.flatMap((e) => (e.type === 'scored' && e.seat === seat ? [e] : []));
  const sum = (some: typeof scored) => some.reduce((n, e) => n + e.points, 0);
  const total = pointsText(sum(scored));
  const reasons = [...Map.groupBy(scored, (e) => e.reason)].map(([why, same]) => ({ why, n: sum(same) }));
  const [first, second] = reasons;
  if (!first) return total;
  if (!second) return `${total} for ${first.why}`;
  // A no-break space, so that no number ends a line.
  const parts = reasons.map(({ why, n }) => `${n < 0 ? '−' : ''}${Math.abs(n)}\u00a0for ${why}`);
  return `${sum(scored) === 0 ? '0 points in all' : total}: ${parts.join(', ')}`;
}

/** "+3 points", "−1 point" */
export const pointsText = (points: number) =>
  points === 0 ? 'no points' : `${points > 0 ? '+' : '−'}${count(Math.abs(points), 'point')}`;
