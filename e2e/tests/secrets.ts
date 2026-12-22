import { expect } from '@playwright/test';
import type { PublicLogEntry, ServerMessage } from '@root/protocol';
import type { Person } from './person.ts';

const CARD_ID = /\b[a-z]+(?:-[a-z]+)*-(?:fox|rabbit|mouse|bird)-\d+\b/g;

/** Everybody can look at the cards here, and at nothing in the deck or in a hand. The Decree is a pile. */
const OPEN_ZONES = ['discard', 'available', 'play', 'pile'];
/** Cards that everybody saw because they were played, or because they came to or from an open place. */
const shownToAll = (entry: PublicLogEntry): string[] =>
  'events' in entry
    ? entry.events.flatMap((e) => {
        if (e.type === 'ambushPlayed') return [e.card];
        if (e.type !== 'cardMoved' || !e.card) return [];
        return OPEN_ZONES.includes(e.from.zone) || OPEN_ZONES.includes(e.to.zone) ? [e.card] : [];
      })
    : [];
/** Cards that an effect showed to this seat alone. */
const shownTo = (entry: PublicLogEntry, seat: number | null): string[] =>
  'events' in entry && seat !== null
    ? entry.events.flatMap((e) => (e.type === 'handShown' && e.to === seat ? (e.cards ?? []) : []))
    : [];

/**
 * Looks at every message each person was sent. It may name a card only if that card had been in the person's own
 * hand, or had been in the open, by then. That covers the hands of others, the deck and the order of the draws.
 * What the message says about the present may never name a card that is in someone else's hand, even if everyone
 * has seen that card before.
 * Returns how many times a card in someone else's hand was looked for.
 */
export function expectSecretsKept(people: Person[]): number {
  const seen = people.map(({ name, states }) => ({ name, states }));
  const publicSince = new Map<string, number>();
  /** By version, then by player id: the cards their owner was shown. */
  const hands = new Map<number, Map<number, string[]>>();
  for (const s of seen.flatMap((p) => p.states)) {
    for (const entry of s.log.entries) {
      for (const card of shownToAll(entry)) {
        publicSince.set(card, Math.min(entry.version, publicSince.get(card) ?? Infinity));
      }
    }
    if (s.you === null || !s.view) continue;
    if (!hands.has(s.version)) hands.set(s.version, new Map());
    hands.get(s.version)?.set(s.you, s.view.hand);
  }

  const leaks = new Set<string>();
  let looked = 0;
  for (const { name, states } of seen) {
    const owned = new Set<string>();
    for (const s of states) {
      const shown = s.view?.hand ?? [];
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
