import type { Decision, Option, Seat } from '@root/engine';
import { cardThing, isAlike, isChampion, type Stage, type Thing, thingOf } from './choose.ts';

/*
 * What putting something down in a place means, as options the engine offered. It only compares what an option says it
 * moves, from where and to where, so a place that no option names never lights up.
 */

/** What is held. `from` is null for a card, which is only in one place. */
export interface Grab {
  thing: Thing;
  from: Thing | null;
}

/** Somewhere to drop it: a place such as `clearing:c1` or `pile:move:1`, or one of these. */
export type Spot = string;
export const seatSpot = (seat: Seat): Spot => `seat:${seat}`;
/** A player's pieces in one place, to fight them there. */
export const foeSpot = (place: Thing, seat: Seat): Spot => `${place}/${seat}`;
/** For pieces that go to several places at once. */
export const MAP: Spot = 'map';
export const DISCARD: Spot = thingOf({ at: 'discard' });
/** The space on a player's own board where a card for this action goes. */
export const actionSpot = (action: string): Spot => `action:${action}`;

const isItem = (thing: Thing) => thing.startsWith('item:');

function spotsOf(o: Option, grab: Grab, holder: Seat): Spot[] {
  if (isItem(grab.thing)) {
    const uses = usesFor(o, grab);
    if (uses.length > 0) return [actionSpot(o.action), ...uses];
  }
  const spots = placesFor(o, grab, holder);
  return o.subject?.type === 'card' && spots.length > 0 ? [actionSpot(o.action), ...spots] : spots;
}

/** An item is used up by what it does, so what counts is where that happens. */
function usesFor(o: Option, { thing, from }: Grab): Spot[] {
  if (!o.costs?.some((c) => isAlike(c.subject, thing) && thingOf(c.from) === from)) return [];
  const isAttack = o.target !== undefined && o.subject?.type !== 'pawn';
  const there = [o.to, o.from].find((x) => x?.at === 'clearing' || x?.at === 'forest');
  const on = o.subject?.type === 'item' || o.subject?.type === 'card' ? [thingOf(o.subject)] : [];
  if (isAttack)
    return [...(there ? [foeSpot(thingOf(there), o.target ?? -1)] : []), seatSpot(o.target ?? -1), ...on];
  return [...(there ? [thingOf(there)] : []), ...on];
}

function placesFor(o: Option, { thing, from }: Grab, holder: Seat): Spot[] {
  if (o.subject && thingOf(o.subject) === thing) {
    if (from && (!o.from || thingOf(o.from) !== from)) return [];
    // A crafted card may go to the discard pile, but its player gets something for it.
    if (o.action === 'craft') return [seatSpot(holder)];
    const { to } = o;
    if (!to) return o.from?.at === 'supply' ? [MAP] : [];
    if (to.at === 'clearing' || to.at === 'forest' || to.at === 'discard' || to.at === 'market')
      return [thingOf(to)];
    if (to.at === 'pile') return [thingOf(to), seatSpot(to.seat)];
    return 'seat' in to ? [seatSpot(to.seat)] : [];
  }
  // What pays for it, put down on the rocks.
  if (o.subject?.type === 'path') return o.card && cardThing(o.card) === thing ? [thingOf(o.subject)] : [];
  const isOwnPiece = /^(warrior|pawn|piece:warrior:[^:]+):/.test(thing) && thing.endsWith(`:${holder}`);
  if (isOwnPiece && !o.subject && o.target !== undefined && o.to && thingOf(o.to) === from)
    return [foeSpot(from, o.target), seatSpot(o.target)];
  return [];
}

/** How many can be picked up at once, if that is a choice. */
export function amountsOf(d: Decision, grab: Grab): { min: number; max: number } | null {
  const counts = d.options.flatMap((o) =>
    o.param?.type === 'count' && spotsOf(o, grab, d.seat).length > 0 ? [o.param] : [],
  );
  if (counts.length === 0) return null;
  const [min, max] = [Math.min(...counts.map((c) => c.min)), Math.max(...counts.map((c) => c.max))];
  return max > min ? { min, max } : null;
}

/** Everywhere this can be dropped now. */
export const spotsFor = (d: Decision, grab: Grab): Set<Spot> =>
  new Set(d.options.flatMap((o) => spotsOf(o, grab, d.seat)));

/** Whether its player's own board is the only place for it. */
export const isOnlyForBoard = (d: Decision, grab: Grab): boolean => {
  const [spot, ...others] = spotsFor(d, grab);
  return spot === seatSpot(d.seat) && others.length === 0;
};

export const canGrab = (d: Decision, grab: Grab): boolean =>
  d.options.some((o) => spotsOf(o, grab, d.seat).length > 0);

/** Whether any of this can begin at pieces on the map, which then have the violet edge. Mostly they are the player's own. */
export const hasPieceFor = (d: Decision, options: readonly Option[]): boolean =>
  options.some((o) => {
    const own = thingOf({ type: 'warrior', seat: d.seat });
    const isPiece = o.subject && o.subject.type !== 'card' && o.subject.type !== 'item';
    const things = isPiece && o.subject ? [own, thingOf(o.subject)] : [own];
    return [o.from, o.to].some(
      (at) =>
        (at?.at === 'clearing' || at?.at === 'forest') &&
        things.some((thing) => spotsOf(o, { thing, from: thingOf(at) }, d.seat).length > 0),
    );
  });

/**
 * Whether the question is which warriors go. Then the violet edge is on them, as when nothing was begun yet, and not on
 * the clearings they are in, which would look like places to go to.
 */
export function asksWhichWarriors(d: Decision, stage: Stage): boolean {
  if (stage.at !== 'choose' || (stage.facet !== 'from' && stage.facet !== 'subject')) return false;
  const options = stage.choices.flatMap((c) => c.options);
  const isMove = ({ subject, from, to }: Option) =>
    (subject?.type === 'warrior' || (subject?.type === 'piece' && isChampion(thingOf(subject)))) &&
    (from?.at === 'clearing' || from?.at === 'forest') &&
    (to?.at === 'clearing' || to?.at === 'forest') &&
    canGrab(d, { thing: thingOf(subject), from: thingOf(from) });
  // Once their clearing is chosen, the edge would be on too many.
  const isOpen = d.options.filter((o) => o.action === stage.example.action).length === options.length;
  const armies = new Set(options.map((o) => JSON.stringify([o.subject, o.from])));
  return isOpen && armies.size > 1 && options.every(isMove);
}

/** What dropping it there can mean. */
export const droppedOn = (d: Decision, grab: Grab, spot: Spot): string[] =>
  d.options.filter((o) => spotsOf(o, grab, d.seat).includes(spot)).map((o) => o.id);
