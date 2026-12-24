import type { Decision, Option } from '@root/engine';
import { type Draft, stageOf, thingOf } from './choose.ts';
import type { Grab } from './drop.ts';

/** The army or pawn that the player has chosen to move from one place, if all that is asked now is where it goes. */
export function onItsWay(decision: Decision | null, draft: Draft): Grab | null {
  if (!decision || draft.decisionId !== decision.id || draft.steps.length === 0) return null;
  const stage = stageOf(decision, draft);
  if (stage.at !== 'choose' || stage.facet !== 'to') return null;
  const grabs = stage.choices.flatMap((c) => c.options.map(grabOf));
  const [first] = grabs;
  return first && grabs.every((g) => g?.thing === first.thing && g.from === first.from) ? first : null;
}

const isPlace = (place: Option['from']) => place?.at === 'clearing' || place?.at === 'forest';
function grabOf({ subject, from, to }: Option): Grab | null {
  if (!subject || !from || !isPlace(from) || !isPlace(to)) return null;
  return subject.type === 'warrior' || subject.type === 'pawn'
    ? { thing: thingOf(subject), from: thingOf(from) }
    : null;
}
