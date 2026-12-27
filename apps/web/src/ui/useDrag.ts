import type { Seat } from '@root/engine';
import { isFoe, isFromMap, isPlace } from '../lib/aim.ts';
import { championThing, type Thing, thingOf } from '../lib/choose.ts';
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

/** How many of these are in the player's hand, so that they don't seem to be here as well. For a battle, all of them stay. */
export const useHeldFrom = (thing: Thing, from: Thing) =>
  useHeld(({ held }) => {
    if (held?.grab.thing !== thing || held.grab.from !== from || !isInHand(held)) return 0;
    const isOnlyToFight = [...held.spots].every((spot) => isFoe(spot) || spot.startsWith('seat:'));
    return isOnlyToFight ? 0 : (held.amount?.value ?? 1);
  });

/** Whether one of these is in the player's hand, and how many of the others go along: warriors with names of their own. */
const useLed = (things: Thing[], from: Thing): number | null =>
  useHeld(({ held }) => {
    if (!held || !things.includes(held.grab.thing) || held.grab.from !== from || !isInHand(held)) return null;
    return [...held.spots].some(isPlace) ? (held.amount?.value ?? 0) : null;
  });
export const useIsLeaving = (thing: Thing, from: Thing) => useLed([thing], from) !== null;
/** Whether one of an army's leaders is in the player's hand. */
export const useIsLed = (seat: Seat, from: Thing, champions: string[]) =>
  useLed(
    champions.map((name) => championThing(seat, name)),
    from,
  ) !== null;
/** How many warriors are in the player's hand, by themselves or behind one of those. */
export const useWarriorsHeld = (seat: Seat, from: Thing, champions: string[]) => {
  const alone = useHeldFrom(thingOf({ type: 'warrior', seat }), from);
  const led = useLed(
    champions.map((name) => championThing(seat, name)),
    from,
  );
  return alone + (led ?? 0);
};

/** What to ask while an army or a pawn was clicked, and arrows and swords show what it can do. Buttons have a question of their own. */
export const useWhereTo = (): string | null =>
  useHeld(({ held }) => {
    if (held?.isDown) return 'How many go? Click a number.';
    if (!held?.byClick || held.implied || held.returning || !isFromMap(held)) return null;
    const [canGo, canFight] = [isPlace, isFoe].map((is) => [...held.spots].some(is));
    // From a forest it can be too short a way for an arrow.
    if (held.grab.from?.startsWith('forest:')) {
      const isOnlyOut = [...held.spots].every((spot) => spot.startsWith('clearing:'));
      return `Where to? Click a clearing with a violet edge${isOnlyOut ? '' : ', or an arrow'}.`;
    }
    // Beside a letter there isn't always room for an arrow.
    if (canGo && !canFight && [...held.spots].some((spot) => spot.startsWith('forest:')))
      return 'Where to? Click an arrow or a violet letter.';
    // Or it could seem to be about the warriors beside it.
    if (canGo && held.grab.thing.startsWith('piece:token:'))
      return 'Where does this token go? Click an arrow.';
    if (canGo)
      return canFight ? 'Click an arrow to move, or an enemy to battle.' : 'Where to? Click an arrow.';
    return canFight ? 'Click an enemy to battle.' : null;
  });

/** Whether an army or a pawn is held that can fight these. With a card or an item it may be a gift. */
export const useCanFight = (spot: Spot) =>
  useHeld(({ held }) => !!held && isFromMap(held) && isFoe(spot) && held.spots.has(spot));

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
