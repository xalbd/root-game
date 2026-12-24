import { isFromMap, isPlace } from '../lib/aim.ts';
import type { Thing } from '../lib/choose.ts';
import { isInHand, useHeld } from '../lib/drag.ts';
import { canGrab, type Spot } from '../lib/drop.ts';
import { openDecision, useRoom } from '../lib/store.ts';
import { useLookingOnly } from './lookingOnly.ts';

/** Props for something that can be dragged. There are none while it can't go anywhere. */
export function useGrab(thing: Thing, from: Thing | null = null) {
  const looking = useLookingOnly();
  const can = useRoom((room) => {
    const decision = openDecision(room);
    return decision !== null && canGrab(decision, { thing, from });
  });
  return can && !looking ? { 'data-grab': thing, 'data-from': from ?? undefined } : {};
}

/** How many of these are in the player's hand, so that they don't seem to be here as well. */
export const useHeldFrom = (thing: Thing, from: Thing) =>
  useHeld(({ held }) =>
    held?.grab.thing === thing && held.grab.from === from && isInHand(held) ? (held.amount?.value ?? 1) : 0,
  );

/** What to ask while an army or a pawn was clicked and arrows show where it can go. Buttons have a question of their own. */
export const useWhereTo = (): string | null =>
  useHeld(({ held }) =>
    held?.byClick && !held.implied && !held.returning && isFromMap(held) && [...held.spots].some(isPlace)
      ? 'Where to? Click an arrow.'
      : null,
  );

/** Whether what is held can go here, and whether it is right above. */
export const useDropState = (spot: Spot) =>
  useHeld(({ held }) =>
    (held?.aim ?? held?.over) === spot ? 'over' : held?.spots.has(spot) ? 'legal' : undefined,
  );

/** Props for somewhere to drop things. The look is in styles.css. */
export function useDrop(spot: Spot) {
  const state = useDropState(spot);
  return useLookingOnly() ? {} : { 'data-drop': spot, 'data-dropping': state };
}
