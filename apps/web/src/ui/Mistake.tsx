import type { Decision } from '@root/engine';
import { thingName } from '../lib/choiceText.ts';
import type { Draft } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { lastMistake } from '../lib/whyNot.ts';

/** What was clicked last, if it was no use, and why. */
export function Mistake({ decision, draft, names }: { decision: Decision; draft: Draft; names: Names }) {
  const mistake = lastMistake(decision, draft);
  if (!mistake) return null;
  const { thing, why } = mistake;
  return (
    <p role="status" className="text-sm font-medium">
      {thingName(thing, names)} can't be chosen now. {why && `${why.reason} (Law ${why.lawRef})`}
    </p>
  );
}
