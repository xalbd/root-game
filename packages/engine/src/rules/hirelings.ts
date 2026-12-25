import {
  CONTROL_DIE,
  getHireling,
  getHirelingCard,
  HIRELING_COUNT,
  HIRELINGS,
} from '../content/hirelings.ts';
import type { Option } from '../core/decisions.ts';
import { controllerOf, hirelingIn, hirelingSeats } from '../core/hirelings.ts';
import type { Ctx, FrameHandler, Game, HirelingModule, Rules } from '../core/module.ts';
import type { ClearingId, FactionId, HirelingId, Seat } from '../core/types.ts';
import { factionOf, seatOf } from './hooks.ts';
import { inClearing, placePieces } from './pieces.ts';
import { canPlace, inSupply, pieceKind } from './queries.ts';
import { isScoring } from './score.ts';

/* Who has which hireling, and for how long (Law 22.1). */

/** Those that can be dealt with these factions (Law 19.6.5), by the front of their cards. */
export const hirelingsFor = (rules: Rules, factions: FactionId[], chosen?: HirelingId[]): HirelingId[] =>
  HIRELINGS.filter(
    ({ id, demoted, factions: same }) =>
      rules.hirelings[id] !== undefined &&
      rules.hirelings[demoted.id] !== undefined &&
      !same.some((x) => factions.includes(x)) &&
      (!chosen || chosen.includes(id)),
  ).map((x) => x.id);

/** Law 19.6.1 and 19.6.2, in the order in which the cards are dealt. */
export function dealHirelings(
  rules: Rules,
  chosen: HirelingId[],
  factions: FactionId[],
  mix: <T>(list: T[]) => T[],
): HirelingModule[] {
  const dealt = mix(hirelingsFor(rules, factions, chosen)).slice(0, HIRELING_COUNT);
  const demotions = Math.max(0, Math.min(factions.length - 2, dealt.length));
  const demoted = mix(dealt).slice(0, demotions);
  return dealt.map((id) => {
    const card = getHirelingCard(id);
    return rules.hirelings[demoted.includes(id) ? card.demoted.id : id] as HirelingModule;
  });
}

/** Law 19.6.3: the last player first, and then the other way round the table. */
export const hirelingSetup: FrameHandler = {
  enter(c, f) {
    const i = f.data as number;
    const seat = hirelingSeats(c.s)[i];
    if (seat === undefined) return c.pop();
    c.goto('next', i + 1);
    const n = c.s.seats.length;
    const frame = factionOf(c, seat).setup;
    if (frame) c.push(frame, 'start', { seat, by: (((n - 1 - i) % n) + n) % n } satisfies SettingUp);
  },
};
/** The data of a hireling's `setup` frame. `by` makes the choices, although nobody controls it yet. */
export type SettingUp = { seat: Seat; by: Seat };

const heldBy = (g: Game, seat: Seat): Seat[] =>
  hirelingSeats(g.s).filter((h) => controllerOf(g.s, h) === seat);
/** After "the", which some have on their card: "The Exile". */
export const hirelingName = (g: Game, h: Seat) => getHireling(seatOf(g, h).faction).name.replace(/^The /, '');

/** Law 22.1, at the end of a player's turn. */
export const hirelingTurn: FrameHandler = {
  enter(c, f) {
    const { seat, number } = c.s.turn;
    if (f.step === 'tire') {
      // 22.1.3
      for (const h of heldBy(c, seat))
        if ((hirelingIn(c.s, h)?.since ?? number) < number)
          c.emit({ type: 'hirelingTired', hireling: h, seat });
      return c.goto('give');
    }
    if (f.step === 'give') {
      const h = heldBy(c, seat).find((x) => hirelingIn(c.s, x)?.left === 0);
      if (h === undefined) return c.goto('take');
      const others = [...c.s.seats.keys()].filter((x) => x !== seat);
      const [only] = others;
      if (others.length === 1 && only !== undefined) return hire(c, h, only, seat);
      return c.ask({
        seat,
        kind: 'hirelings.give',
        lawRef: '22.1.3',
        prompt: `Your time with the ${hirelingName(c, h)} is over. Give the card to another player.`,
        options: others.map((target) => ({
          id: `give:${h}:${target}`,
          action: 'giveHireling',
          label: `Give the ${hirelingName(c, h)} to`,
          target,
        })),
        unavailable: [],
      });
    }
    // 22.1.1
    const free = hirelingSeats(c.s).filter((h) => controllerOf(c.s, h) === null);
    const [only] = free;
    if ((c.s.hiring?.earned[seat] ?? 0) <= 0 || only === undefined) return c.pop();
    if (free.length === 1) return hire(c, only, seat, null);
    c.ask({
      seat,
      kind: 'hirelings.take',
      lawRef: '22.1.1',
      prompt: 'Choose a hireling to work for you.',
      options: free.map((h) => ({
        id: `hire:${h}`,
        action: 'hire',
        label: `Hire the ${hirelingName(c, h)}`,
        hireling: h,
      })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.action === 'hire') return hire(c, Number(o.id.slice('hire:'.length)), seat, null);
    hire(c, Number(o.id.split(':')[1]), o.target as Seat, seat);
  },
};

/** Law 22.1.2, and then what the card says for when it is hired (22.2.1). */
function hire(c: Ctx, hireling: Seat, seat: Seat, from: Seat | null) {
  const pips = CONTROL_DIE[c.random(CONTROL_DIE.length)] as (typeof CONTROL_DIE)[number];
  const count = leads(c, seat) ? pips.gold : pips.gold + pips.red;
  c.emit({ type: 'hirelingHired', hireling, seat, from, pips: { ...pips }, count });
  const { whenHired } = factionOf(c, hireling) as HirelingModule;
  if (whenHired) c.push(whenHired, 'start', { seat: hireling, from });
}
/** The data of a `whenHired` frame. `from` had it before, if anyone did. */
export type Hired = { seat: Seat; from: Seat | null };

/** Whether a player has the most points or is tied for it. Never without a score marker. */
const leads = (g: Game, seat: Seat): boolean =>
  isScoring(g, seat) &&
  g.s.seats.every((other, x) => !isScoring(g, x) || other.score <= seatOf(g, seat).score);

/** Pieces that go into a clearing together, by name. */
type Group = Record<string, number>;
type Placing = {
  /** Who chooses: the hireling, or the player who sets it up. */
  by: Seat;
  hireling: Seat;
  group: Group;
  among: ClearingId[];
  /** How many clearings to choose, one after another. */
  times: number;
  /** The same one can't be chosen twice. */
  apart?: true;
  /** They may stop. */
  may?: true;
  lawRef: string;
  prompt: string;
};
/** Have pieces of a hireling placed, in clearings to choose among. Without a choice it happens at once. */
export function placeAmong(c: Ctx, p: Omit<Placing, 'lawRef'> & { lawRef?: string }) {
  c.push('hirelings.place', 'ask', { lawRef: '22.2', ...p } satisfies Placing);
}
/** Whether at least one piece of each kind can go there. */
const fits = (g: Game, seat: Seat, group: Group, at: ClearingId) =>
  Object.keys(group).every((name) => canPlace(g, seat, name, at) && inSupply(g, seat, name) > 0);
export const placeFrame: FrameHandler = {
  enter(c, f) {
    const { by, hireling, group, among, times, may, lawRef, prompt } = f.data as Placing;
    const places = [...new Set(among)].filter((at) => fits(c, hireling, group, at));
    const [only] = places;
    if (times <= 0 || only === undefined) return c.pop();
    if (places.length === 1 && !may) return place(c, f.data as Placing, only);
    const [name = 'warrior'] = Object.keys(group);
    const kind = pieceKind(c, hireling, name);
    c.ask({
      seat: by,
      kind: 'hirelings.place',
      lawRef,
      prompt,
      options: [
        ...places.map(
          (at): Option => ({
            id: `place:${at}`,
            action: 'place',
            label: 'Place here',
            subject:
              name === 'warrior'
                ? { type: 'warrior', seat: hireling }
                : { type: 'piece', seat: hireling, kind, name },
            from: { at: 'supply', seat: hireling },
            to: inClearing(at),
          }),
        ),
        ...(may ? [{ id: 'done', action: 'done', label: 'Place nothing' }] : []),
      ],
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    if (o.to?.at !== 'clearing') return c.pop();
    place(c, f.data as Placing, o.to.clearing);
  },
};
function place(c: Ctx, p: Placing, at: ClearingId) {
  // Once for each time that it is named.
  const among = p.apart ? p.among.toSpliced(p.among.indexOf(at), 1) : p.among;
  c.goto('ask', { ...p, among, times: p.times - 1 } satisfies Placing);
  for (const [name, count] of Object.entries(p.group)) placePieces(c, p.hireling, name, at, count);
}
