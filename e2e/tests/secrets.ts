import { expect } from '@playwright/test';
import type { PublicLogEntry, ServerMessage } from '@root/protocol';
import type { Person } from './person.ts';

const CARD_ID = /\b[a-z]+(?:-[a-z]+)*-(?:fox|rabbit|mouse|bird)-\d+\b/g;

/** Playing an ambush is the only way a card becomes public in this game. */
const played = (entry: PublicLogEntry): string[] =>
  'events' in entry ? entry.events.flatMap((e) => (e.type === 'ambushPlayed' ? [e.card] : [])) : [];

/**
 * Looks at every message each person was sent. It may name a card only if that card had been in the person's own
 * hand, or had been played, by then. That covers the hands of others, the deck and the order of the draws.
 * Returns how many times a card in someone else's hand was looked for.
 */
export function expectSecretsKept(people: Person[]): number {
  const seen = people.map(({ name, states }) => ({ name, states }));
  const publicSince = new Map<string, number>();
  /** By version, then by player id: the cards their owner was shown. */
  const hands = new Map<number, Map<number, string[]>>();
  for (const s of seen.flatMap((p) => p.states)) {
    for (const entry of s.log.entries) {
      for (const card of played(entry)) {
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
      const named = JSON.stringify(s).match(CARD_ID) ?? [];
      const wrong = [
        ...named.filter((card) => !owned.has(card) && !((publicSince.get(card) ?? Infinity) <= s.version)),
        ...shown.filter((card) => others.includes(card)),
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
