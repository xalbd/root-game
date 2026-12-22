import type { Thing } from '../lib/choose.ts';
import { useHeld } from '../lib/drag.ts';
import { canGrab, type Spot } from '../lib/drop.ts';
import { openDecision, useRoom } from '../lib/store.ts';

/** Props for something that can be dragged. There are none while it can't go anywhere. */
export function useGrab(thing: Thing, from: Thing | null = null) {
  const can = useRoom((room) => {
    const decision = openDecision(room);
    return decision !== null && canGrab(decision, { thing, from });
  });
  return can ? { 'data-grab': thing, 'data-from': from ?? undefined } : {};
}

/** Whether what is held can go here, and whether it is right above. */
export const useDropState = (spot: Spot) =>
  useHeld(({ held }) => (held?.over === spot ? 'over' : held?.spots.has(spot) ? 'legal' : undefined));

/** Props for somewhere to drop things. The look is in styles.css. */
export const useDrop = (spot: Spot) => ({ 'data-drop': spot, 'data-dropping': useDropState(spot) });
