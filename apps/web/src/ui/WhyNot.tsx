import type { Decision, Refused } from '@root/engine';
import type { Draft } from '../lib/choose.ts';
import { type Point, useHeld } from '../lib/drag.ts';
import { lastMistake } from '../lib/whyNot.ts';
import { besidePoint } from './besidePoint.ts';
import { useIsPhone } from './useIsPhone.ts';
import { WithPlaces } from './WithPlaces.tsx';

/** Beside a clearing that won't do. After a click the question says the same, so this isn't read out. */
export const WhyNot = ({ why, at, gap }: { why: Refused; at: Point; gap: number }) => (
  <p
    aria-hidden="true"
    data-why-not=""
    className="pointer-events-none fixed z-50 w-max max-w-64 rounded-md border-2 border-[#b3261e] bg-panel px-2.5 py-1.5 text-sm font-medium shadow-lg"
    style={besidePoint(at, gap)}
  >
    <WithPlaces text={why.reason} /> <span className="font-normal whitespace-nowrap">(Law {why.lawRef})</span>
  </p>
);

/** After a click on a clearing that won't do. */
export function WhyNotHere({ decision, draft }: { decision: Decision | undefined; draft: Draft }) {
  const { putAt, held } = useHeld();
  const isPhone = useIsPhone();
  if (!decision || !putAt || (held && !held.implied) || isPhone) return null;
  const why = lastMistake(decision, draft)?.why;
  return why ? <WhyNot why={why} at={putAt} gap={16} /> : null;
}
