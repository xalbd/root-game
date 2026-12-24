import type { Decision, Refused } from '@root/engine';
import {
  clearingOfThing,
  type Draft,
  emptyDraft,
  isBesideThePoint,
  stageOf,
  type Thing,
  thingOf,
} from './choose.ts';

/* Why a clearing won't do. The reasons come from the engine, like the options. */

interface Tried {
  /** Undefined if it isn't known yet. */
  action: string | undefined;
  piece: string | undefined;
  from: string | null;
  /** Null if `from` itself is what won't do. */
  at: string | null;
}

/** `piece:building:sawmill:0`, as `thingOf` writes it. */
const pieceOf = (thing: Thing | undefined) => (thing?.startsWith('piece:') ? thing.split(':')[2] : undefined);

function find(d: Decision, { action, piece, from, at }: Tried): Refused | null {
  const fits = (d.refused ?? []).filter(
    (r) =>
      r.action === action &&
      (!r.piece || !piece || r.piece === piece) &&
      (at === null ? r.from === from && !r.at : (!r.at || r.at === at) && (!r.from || r.from === from)),
  );
  const exactness = (r: Refused) => [r.piece, r.from, r.at].filter(Boolean).length;
  return fits.toSorted((a, b) => exactness(b) - exactness(a))[0] ?? null;
}

interface Mistake {
  thing: Thing;
  why: Refused | null;
  /** It is where the move that was begun sets out from. */
  isStart?: boolean;
  /** It is part of what was chosen before. */
  isChosen?: boolean;
}

/** What was clicked last without any use, and why, if that is known. */
export function lastMistake(d: Decision, draft: Draft): Mistake | null {
  if (draft.decisionId !== d.id) return null;
  const isBeside = isBesideThePoint(d, draft);
  const thing = isBeside ? draft.look : draft.wrong;
  if (!thing) return null;
  const clearing = clearingOfThing(thing);
  const stage = stageOf(d, isBeside ? emptyDraft : draft);
  if (!clearing) return { thing, why: null };
  if (stage.at === 'look') return { thing, why: whyNotThere(d, stage.thing, stage.thing, clearing) };
  if (stage.at === 'confirm' || stage.at === 'amount') {
    const { from, to } = stage.option;
    return { thing, why: null, isChosen: [from, to].some((p) => p && thingOf(p) === thing) };
  }
  if (stage.at !== 'choose') return { thing, why: null };
  const { known, facet, example } = stage;
  if (facet === 'to' && example.subject?.type === 'warrior' && clearingOfThing(known.from ?? '') === clearing)
    return { thing, why: null, isStart: true };
  if (known.to === thing) return { thing, why: null, isChosen: true };
  const about = { action: example.action, piece: pieceOf(known.subject) };
  const where =
    facet === 'from'
      ? { from: clearing, at: clearingOfThing(known.to ?? '') }
      : { from: clearingOfThing(known.from ?? ''), at: clearing };
  return { thing, why: find(d, { ...about, ...where }) };
}

/** Why what is held can't go to a clearing. */
export function whyNotThere(d: Decision, held: Thing, from: Thing | null, clearing: string): Refused | null {
  const start = from && clearingOfThing(from);
  const piece = pieceOf(held);
  const isMoving = /^(warrior|clearing|piece:warrior):/.test(held) && start !== null;
  if (start === clearing || (!piece && !isMoving)) return null;
  const action = isMoving
    ? 'move'
    : d.options.find((o) => o.subject?.type === 'piece' && o.subject.name === piece)?.action;
  return find(d, { action, piece, from: start, at: clearing });
}
