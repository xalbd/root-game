import type { Decision } from '@root/engine';
import { thingName } from '../lib/choiceText.ts';
import type { Draft } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { lastMistake } from '../lib/whyNot.ts';
import { WithPlaces } from './WithPlaces.tsx';

interface Props {
  decision: Decision;
  draft: Draft;
  names: Names;
  /** It has nothing to do with the question, which is said elsewhere. */
  isElsewhere?: boolean;
}

/** What was clicked last, if it was no use, and why. */
export function Mistake({ decision, draft, names, isElsewhere = false }: Props) {
  const mistake = lastMistake(decision, draft);
  if (!mistake) return null;
  const { thing, why, isStart, isChosen } = mistake;
  const name = thingName(thing, names);
  const what = isStart
    ? `You are moving from ${name}.`
    : isChosen
      ? `${name} is chosen already.`
      : !isElsewhere && `${name} can't be chosen now. `;
  return (
    <p role="status" className="text-sm font-medium">
      <WithPlaces text={(what || '') + (why ? `${why.reason} (Law ${why.lawRef})` : '')} />
    </p>
  );
}
