import { expect } from '@playwright/test';
import type { PublicLogEntry, RoomState, ServerMessage } from '@root/protocol';
import type { Person } from './person.ts';

const CARD_ID = /\b[a-z]+(?:-[a-z]+)*-(?:fox|rabbit|mouse|bird)-\d+\b/g;

type View = NonNullable<RoomState['view']>;
type Happened = Extract<PublicLogEntry, { events: unknown }>['events'][number];
type Zone = Extract<Happened, { type: 'cardMoved' }>['from'];
/** Piles that only their owner may look at. Others, such as the Decree, are open. */
const SECRET_PILES = ['supporters'];
/** Everybody can look at the cards here, and at nothing in the deck, in a hand or in a secret pile. */
const isOpen = (zone: Zone) =>
  zone.zone === 'pile'
    ? !SECRET_PILES.includes(zone.pile)
    : ['discard', 'available', 'play'].includes(zone.zone);
/** Hands that always lie open, such as that of the Riverfolk (Law 11.2.3). */
const openHands = (view: View): string[] => view.seats.flatMap((seat) => seat.hand ?? []);
/** Everything that this player holds and nobody else may see. */
const holds = (view: View): string[] => [
  ...view.hand.filter((card) => !openHands(view).includes(card)),
  ...view.seats.flatMap((seat) =>
    (seat.seat === view.you ? SECRET_PILES : []).flatMap((pile) => seat.piles[pile]?.cards ?? []),
  ),
];
/** Cards that everybody saw because they were played, or because they came to or from an open place. */
const shownToAll = (entry: PublicLogEntry): string[] =>
  'events' in entry
    ? entry.events.flatMap((e) => {
        if (e.type === 'ambushPlayed') return [e.card];
        if (e.type !== 'cardMoved' || !e.card) return [];
        return isOpen(e.from) || isOpen(e.to) ? [e.card] : [];
      })
    : [];
/** Cards that an effect showed to this seat alone. */
const shownTo = (entry: PublicLogEntry, seat: number | null): string[] =>
  'events' in entry && seat !== null
    ? entry.events.flatMap((e) => (e.type === 'handShown' && e.to === seat ? (e.cards ?? []) : []))
    : [];

/**
 * Looks at every message each person was sent. It may name a card only if that card had been in the person's own
 * hand or secret pile, or had been in the open, by then. That covers what others hold, the deck and the order of the
 * draws. What the message says about the present may never name a card that someone else holds, even if everyone has
 * seen that card before.
 * Returns how many times a card that someone else held was looked for.
 */
export function expectSecretsKept(people: Person[]): number {
  const seen = people.map(({ name, states, pasts }) => ({ name, states, pasts }));
  const publicSince = new Map<string, number>();
  /** By version, then by player id: the cards their owner was shown. */
  const hands = new Map<number, Map<number, string[]>>();
  const isPublicFrom = (card: string, version: number) =>
    publicSince.set(card, Math.min(version, publicSince.get(card) ?? Infinity));
  for (const s of seen.flatMap((p) => p.states)) {
    if (s.view) for (const card of openHands(s.view)) isPublicFrom(card, s.version);
    for (const entry of s.log.entries) {
      for (const card of shownToAll(entry)) isPublicFrom(card, entry.version);
    }
    if (s.you === null || !s.view) continue;
    if (!hands.has(s.version)) hands.set(s.version, new Map());
    hands.get(s.version)?.set(s.you, holds(s.view));
  }

  const leaks = new Set<string>();
  let looked = 0;
  for (const { name, states, pasts } of seen) {
    const owned = new Set<string>();
    const you = states.at(-1)?.you ?? null;
    for (const past of pasts) {
      const others = [...(hands.get(past.version) ?? [])].flatMap(([id, cards]) => (id === you ? [] : cards));
      looked += others.length;
      for (const card of JSON.stringify(past.view).match(CARD_ID) ?? [])
        if (others.includes(card)) leaks.add(`${name} was sent ${card} when looking back at ${past.version}`);
    }
    for (const s of states) {
      const shown = s.view ? holds(s.view) : [];
      const others = [...(hands.get(s.version) ?? [])].flatMap(([id, cards]) => (id === s.you ? [] : cards));
      looked += others.length;
      if (s.you !== null) for (const card of shown) owned.add(card);
      const seat = s.view?.you ?? null;
      for (const card of s.log.entries.flatMap((entry) => shownTo(entry, seat))) owned.add(card);
      const named = JSON.stringify(s).match(CARD_ID) ?? [];
      const wrong = [
        ...named.filter((card) => !owned.has(card) && !((publicSince.get(card) ?? Infinity) <= s.version)),
        ...(JSON.stringify(s.view).match(CARD_ID) ?? []).filter((card) => others.includes(card)),
      ];
      for (const card of wrong) leaks.add(`${name} was sent ${card} in version ${s.version}`);
    }
  }
  expect([...leaks]).toEqual([]);
  return looked;
}

/** A token may travel only in the first message of a socket, and in the reply to whoever joins or asks to rejoin. */
export function expectTokensPrivate(people: Person[]) {
  const tokens = people.flatMap((p) => [...p.tokens]);
  const leaks = people.flatMap((p) =>
    tokens.flatMap((token) => [
      ...p.urls.filter((url) => url.includes(token)).map((url) => `${p.name} requested ${url}`),
      ...p.received
        .filter((text) => text.includes(token) && !(p.tokens.has(token) && isReplyToAsking(text)))
        .map(() => `${p.name} was sent a token`),
    ]),
  );
  expect(leaks).toEqual([]);
}

const isReplyToAsking = (text: string) => (JSON.parse(text) as ServerMessage).type === 'rejoinAsked';
