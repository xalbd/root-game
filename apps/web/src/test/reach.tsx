import {
  applyIntent,
  CLOCKWORK,
  type Decision,
  findCard,
  type GameState,
  getDeck,
  HIRELINGS,
  type Json,
  type Option,
  type Param,
  rules,
  type Session,
  STANDARD,
  setUp,
  startSession,
  type Table,
  UNDRAFTED,
} from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { showAllChoices } from '../lib/allChoices.ts';
import {
  cardThing,
  type Draft,
  emptyDraft,
  isSpread,
  isWayOut,
  spreadOf,
  stageOf,
  thingOf,
} from '../lib/choose.ts';
import { type Point, useHeld } from '../lib/drag.ts';
import { useRoom } from '../lib/store.ts';
import { Room } from '../ui/Room.tsx';
import { FakeSocket } from './fakeSocket.ts';
import { roomFor } from './fixtures.ts';

/*
 * Random games, in which every kind of choice has to be found on the table by keyboard, while the list of all choices
 * is closed.
 */

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollBy = () => {};
  FakeSocket.all = [];
  showAllChoices(false);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const STEPS = 500;
/** How often each action of each kind of question is looked for. */
const TIMES = 1;
const MAX_PRESSES = 5;

function dice(seed: number) {
  let x = seed;
  return (bound: number) => {
    x = (x * 48271) % 2147483647;
    return x % bound;
  };
}
type Pick = ReturnType<typeof dice>;
const any = <T,>(list: T[], pick: Pick) => list[pick(list.length)] as T;

function randomParam(p: Param | undefined, pick: Pick): Json | undefined {
  if (!p) return undefined;
  if (p.type === 'count') return p.min + pick(p.max - p.min + 1);
  if (p.type === 'subset' && (p.atMost || p.min)) {
    const chosen: string[] = [];
    const isOpen = (key: string) =>
      !chosen.includes(key) &&
      !p.atMost?.some(
        ({ count, of }) => of.includes(key) && of.filter((x) => chosen.includes(x)).length >= count,
      );
    while (chosen.length < (p.min ?? p.size)) chosen.push(any(p.of.filter(isOpen), pick));
    return chosen;
  }
  const units = p.type === 'subset' ? [...p.of] : Object.entries(p.max).flatMap(([k, n]) => Array(n).fill(k));
  const size = p.type === 'subset' ? p.size : p.total;
  const chosen = Array.from({ length: size }, () => units.splice(pick(units.length), 1)[0] as string);
  if (p.type === 'subset') return chosen;
  return Object.fromEntries([...Map.groupBy(chosen, (k) => k)].map(([k, all]) => [k, all.length]));
}

const sentOption = (d: Decision): string | undefined =>
  FakeSocket.last.sent
    .map((s) => JSON.parse(s))
    .findLast((m) => m.type === 'intent' && m.intent.decisionId === d.id)?.intent.optionId;

/** Enough of a log to say that nobody is setting up any more. */
const PLAYING: PublicLogEntry[] = [
  { type: 'start', version: 0, events: [{ type: 'phaseStarted', seat: 0, phase: 'birdsong' }] },
];

/** As with the Enter key. */
function press(el: Element) {
  fireEvent.keyDown(el, { key: 'Enter' });
  if (el instanceof HTMLElement) fireEvent.click(el);
}
const canPress = (el: Element) =>
  !el.matches(':disabled, [aria-disabled=true]') && el.closest('fieldset:disabled') === null;
const all = (selector: string) => [...document.querySelectorAll(selector)].filter(canPress);

/** Whatever on the screen could have to do with this option. */
function candidates(o: Option): Element[] {
  const { draft } = useRoom.getState();
  const isBegun = draft.steps.length > 0 || draft.look !== null;
  const things = [
    ...[o.subject, o.from, o.to].flatMap((x) => (x ? [thingOf(x)] : [])),
    ...(o.costs ?? []).map((c) => thingOf(c.subject)),
    // Pieces to choose several from, if that is asked at once.
    ...(isSpread(o.param) ? spreadOf(o.param, {}).map((s) => s.thing) : []).filter((x) =>
      x.startsWith('piece:'),
    ),
  ];
  const cards = [o.card, ...(o.spends ?? []), o.subject?.type === 'card' ? o.subject.card : undefined];
  const inHand = cards.flatMap((card) => (card ? all(`[data-card="${cardThing(card)}"]`) : []));
  return [
    ...all('[data-on-the-spot] button'),
    ...all('[data-part=actions] fieldset button'),
    ...things.flatMap((thing) =>
      // A forest can be entered anywhere, but its letter is the button.
      all(
        `[data-drop="${thing}"], [data-drop="${thing}"] [role=button], button[data-grab="${thing}"], [data-pick-piece="${thing}"]`,
      ),
    ),
    ...inHand,
    // On top of a pile beside the map.
    ...all('[data-zone] button.board-piece-can, button.board-piece-can[data-zone]'),
    ...all('button.board-piece-can[data-hireling], [data-landmark] > [role=button]'),
    // Where one can begin.
    ...(isBegun ? [] : all('[data-board] button, [data-seat] button.board-piece-can')),
  ];
}

/** All that pressing something changes on this side. */
interface Position {
  draft: Draft;
  putAt: Point | null;
}
const START: Position = { draft: emptyDraft, putAt: null };
function goTo({ draft, putAt }: Position) {
  act(() => {
    useRoom.setState({ busy: false, draft });
    useHeld.setState({ held: null, putAt });
  });
  // Pressing the stack of supporters shows those instead.
  const hand = draft === emptyDraft && document.querySelector('[data-pile=hand][aria-pressed=false]');
  if (hand) press(hand);
}

/** Presses things one after the other until this option is sent. Returns how many it took. */
function find(d: Decision, o: Option): number | null {
  let positions = [START];
  const seen = new Set<string>();
  for (let presses = 1; presses <= MAX_PRESSES; presses++) {
    const next: Position[] = [];
    for (const position of positions) {
      goTo(position);
      const n = candidates(o).length;
      for (let i = 0; i < n; i++) {
        if (i > 0) goTo(position);
        const el = candidates(o)[i];
        if (!el || /^(Cancel|All choices)$/.test(el.textContent ?? '')) continue;
        const before = FakeSocket.last.sent.length;
        press(el);
        if (FakeSocket.last.sent.length > before) {
          if (sentOption(d) === o.id) return presses;
          continue;
        }
        const { draft } = useRoom.getState();
        const state = JSON.stringify([draft.look, draft.steps, draft.spread, draft.amount]);
        if (seen.has(state)) continue;
        seen.add(state);
        const stage = stageOf(d, draft);
        if (stage.at === 'spread' && stage.option.id === o.id) return fill(d, o) ? presses : null;
        next.push({ draft, putAt: useHeld.getState().putAt });
      }
    }
    positions = next;
  }
  return null;
}

/** Choose as many as it takes, then confirm. */
function fill(d: Decision, o: Option): boolean {
  if (!isSpread(o.param)) return false;
  for (const { key } of spreadOf(o.param, {})) {
    const stage = stageOf(d, useRoom.getState().draft);
    if (stage.at !== 'spread' || stage.left === 0) break;
    const entry = stage.spread.find((s) => s.key === key);
    const { thing, max = 0 } = entry ?? {};
    const card = thing?.startsWith('card:') ? thing : null;
    for (let i = 0; i < Math.min(max, stage.left); i++) {
      const places = card
        ? all(`[data-card="${card}"]`)
        : [
            ...all(`[data-hit-piece="${thing}"], [data-pick-piece="${thing}"]`),
            ...all(`[data-drop="${thing}"]`),
          ];
      if (!places[0]) return false;
      press(places[0]);
    }
  }
  const confirm = all('[data-part=actions] fieldset .btn-main, [data-on-the-spot] .btn-main').at(-1);
  if (confirm) press(confirm);
  return sentOption(d) === o.id;
}

/** Tables that together have every faction, and how many games they play. A file for each few, so that they run side by side. */
export const testReach = (tables: [string[], number][]) =>
  test.each(tables)(
    'every kind of choice can be made on the table by %s',
    (factions, games) => {
      const found = playAndFind(factions, games);
      expect(found).toBeGreaterThan(factions.length > 3 ? 90 : 60);
    },
    300_000,
  );

/** The same for a Vagabond who is one character after the other, but only for what they do that isn't in `tables`. */
export const testCharacters = (characters: string[], factions: string[], action: RegExp) =>
  test.each(characters)(
    'every kind of choice can be made on the table by the %s',
    (character) => {
      expect(
        playAndFind(factions, 2, {
          prefer: character,
          isAsked: (d, o) => action.test(`${d.kind} ${o.action}`),
        }),
      ).toBeGreaterThan(0);
    },
    300_000,
  );

/** The same for what only a map of an expansion has: the Ferry and closed paths (Law 25). */
export const testMaps = (tables: [string, string[]][]) =>
  test.each(tables)(
    'every kind of choice that the %s map adds can be made on the table by %s',
    (map, factions) => {
      const isAsked = (_: Decision, o: Option) => o.ferry === true || o.action === 'openPath';
      expect(playAndFind(factions, 2, { table: { map }, isAsked })).toBeGreaterThan(0);
    },
    300_000,
  );

/** The same for the crafted cards of a deck, which all lie in front of somebody from the start. */
export const testDecks = (tables: [string, string[]][]) =>
  test.each(tables)(
    'every kind of choice that the %s deck adds can be made on the table by %s',
    (deck, factions) => {
      const base = new Set(getDeck(STANDARD.deck).map((card) => card.id));
      const isNew = (card: string) => !base.has(card);
      const effects = getDeck(deck).flatMap((c) => (c.kind === 'effect' && isNew(c.id) ? [c.effect] : []));
      const arrange = (s: GameState) => {
        s.deck = s.deck.filter((card, i) => {
          const info = findCard(card);
          if (info?.kind !== 'effect' || !info.lasting) return true;
          s.seats[i % factions.length]?.play.push(card);
          return false;
        });
      };
      const isAsked = (d: Decision, o: Option) =>
        effects.includes(d.kind) ||
        /^(leap|keep-or-spend)$/.test(d.kind) ||
        o.action === 'spring' ||
        (o.action.startsWith('use:') && isNew(o.action.slice('use:'.length)));
      expect(playAndFind(factions, 1, { table: { deck }, arrange, byCard: true, isAsked })).toBeGreaterThan(
        9,
      );
    },
    300_000,
  );

interface Focus {
  /** The id of an option to take whenever it is there. */
  prefer?: string;
  table?: Partial<Table>;
  arrange?: (s: GameState) => void;
  /** Each card is a kind of choice, whoever uses it. */
  byCard?: true;
  isAsked: (d: Decision, o: Option) => boolean;
  /** How far each game goes. */
  steps?: number;
}
/** Returns how many kinds of choices came up. */
function playAndFind(factions: string[], games: number, focus?: Focus): number {
  const found = new Map<string, number>();
  const lost: string[] = [];
  const listed = new Set<string>();
  for (let seed = 1; seed <= games; seed++) {
    const pick = dice(seed * 7919);
    const start = setUp(factions, [seed, 2, 3, 4], { ...STANDARD, ...focus?.table });
    focus?.arrange?.(start);
    let game: Session = startSession(start);
    for (let i = 0; i < (focus?.steps ?? STEPS) && game.state.winners.length === 0; i++) {
      const d = any(game.state.pending, pick);
      const byAction = Map.groupBy(d.options, (o) => o.action);
      for (const [action, all] of byAction) {
        const options = focus ? all.filter((o) => focus.isAsked(d, o)) : all;
        const faction = game.state.seats[d.seat]?.faction;
        const kind = focus?.byCard
          ? `${d.kind} ${action.replace(/-\d+$/, '')}`
          : `${faction} ${game.state.turn.phase} ${d.kind} ${action.startsWith('use:') ? 'use' : action}`;
        const times = found.get(kind) ?? 0;
        if (times >= TIMES || options.length === 0) continue;
        found.set(kind, times + 1);
        const o = any(options, pick);
        const room = roomFor(game, d.seat);
        cleanup();
        render(<Room code={room.code} />);
        act(() => FakeSocket.last.accept());
        FakeSocket.last.readyState = FakeSocket.OPEN;
        act(() => FakeSocket.last.receive({ ...room, log: { from: 0, entries: PLAYING } }));
        const question = [...document.querySelectorAll('[data-part=actions] fieldset .btn')].map(
          (b) => b.textContent,
        );
        if (!isWayOut(action) && !isSpread(o.param) && question.length > 0 && question.includes(o.label))
          listed.add(`${d.kind} ${action}`);
        const only = d.options.length === 1 && isSpread(o.param);
        const took = only && fill(d, o) ? 1 : find(d, o);
        if (took === null) lost.push(`${kind}: ${o.id}`);
      }
      const chosen = focus && d.options.find((x) => x.id === focus.prefer);
      const o = chosen ?? any(any([...byAction.values()], pick), pick);
      const param = randomParam(o.param, pick);
      const r = applyIntent(game, d.seat, {
        decisionId: d.id,
        optionId: o.id,
        ...(param === undefined ? {} : { param }),
      });
      if (!r.ok) throw new Error(`${o.id}: ${r.error}`);
      game = r.session;
    }
  }
  // These have no place on the table, or one far from where the player looks, so each has a button. The two piles to draw from have both, because they
  // lie far from where one was looking.
  expect(
    [...listed].filter(
      (x) =>
        !/^(triggers\.|better-burrow-bank |corvid\.expose |clockwork-corvid\.flip |card\.draw |informants |silver-tongue |brazen-demagogue |battle\.ambush spring|hundreds\.(loot|trade) |ruin\.search |(advocates|artisans|expedition|farmers|roamers|spies|vaults)\.)/.test(
          x,
        ),
    ),
  ).toEqual([]);
  expect(lost).toEqual([]);
  return found.size;
}

/** The same for what only landmarks bring: placing them, and what they offer (Law 24). */
export const testLandmarks = (tables: [string[], string[]][]) =>
  test.each(tables)(
    'every kind of choice that %s bring can be made on the table by %s',
    (from, factions) => {
      const isAsked = (d: Decision, o: Option) =>
        d.kind === 'landmark.place' || from.some((id) => o.action.startsWith(`use:${id}`));
      const landmarks = { count: 2 as const, from };
      expect(playAndFind(factions, 2, { table: { landmarks }, isAsked })).toBeGreaterThan(2);
    },
    300_000,
  );

/** The same for the advanced setup, where the factions are drafted (Law 19.8). */
export const testAdvanced = (tables: [number, string[]][]) =>
  test.each(tables)(
    'a table of %i can draft and set up without the list of choices',
    (players, from) => {
      const isAsked = (d: Decision) => d.kind !== 'turn.action' && !d.kind.startsWith('battle.');
      const seats = Array.from({ length: players }, () => UNDRAFTED);
      // A few steps are enough: only what comes before the first turn matters.
      const focus = { table: { advanced: { from } }, isAsked, steps: 40 };
      expect(playAndFind(seats, 3, focus)).toBeGreaterThan(12);
    },
    300_000,
  );

/** The same for hirelings, who work for somebody from the start (Law 22). `cards` are the fronts, and some of them are demoted. */
export const testHirelings = (tables: [string[], string[]][]) =>
  test.each(tables)(
    'every kind of choice that %s bring can be made on the table by %s',
    (cards, factions) => {
      const isAsked = (d: Decision, o: Option) =>
        d.as !== undefined ||
        hirelingNames.test(d.kind) ||
        o.hireling !== undefined ||
        hirelingNames.test(o.action.replace(/^use:/, ''));
      const arrange = (s: GameState) =>
        s.hirelings?.forEach((h, i) => {
          h.controller = i % factions.length;
          // One moves on at once, so that somebody has to give and to hire.
          h.left = i === 0 ? 1 : 40;
        });
      const table = { hirelings: cards };
      expect(playAndFind(factions, 2, { table, arrange, byCard: true, isAsked })).toBeGreaterThan(5);
    },
    300_000,
  );
const hirelingNames = new RegExp(
  `^(hirelings|${HIRELINGS.flatMap((c) => [c.front.id, c.demoted.id]).join('|')})\\.`,
);

/** The same for people who play against Clockwork bots, which decide for themselves. */
export const testClockwork = (tables: string[][]) =>
  test.each(tables.map((table) => [table]))(
    'every kind of choice can be made on the table by whoever plays with %s',
    (factions) => {
      const isAsked = (d: Decision) => d.kind !== 'clockwork.act';
      // With all of their traits, because some of those ask people something.
      const traitsOf = (id: string) => Object.keys(rules.factions[id]?.automaton?.traits ?? {});
      const clockwork = Object.fromEntries(
        CLOCKWORK.map((id) => [id, { level: 'default' as const, traits: traitsOf(id) }]),
      );
      expect(playAndFind(factions, 1, { table: { clockwork }, isAsked, steps: 900 })).toBeGreaterThan(25);
    },
    300_000,
  );
