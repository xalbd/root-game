import { create } from 'zustand';
import { cardOfThing } from './choose.ts';
import { droppedOn, type Grab, type Spot, spotsFor } from './drop.ts';
import { gesture, openDecision, useRoom } from './store.ts';

/*
 * Picking things up with a mouse, pen or finger. Whatever can be held has `data-grab` and wherever it can go has
 * `data-drop`, from the hooks in ui/useDrag.ts. Nobody else is told that something is being held.
 */

interface Point {
  x: number;
  y: number;
}
export interface Held {
  grab: Grab;
  decisionId: string;
  spots: ReadonlySet<Spot>;
  over: Spot | null;
  /** Where it was picked up, on the screen. */
  start: Point;
  at: Point;
  /** Let go where it can't be, and on its way to where it was. */
  returning: boolean;
}
export const useHeld = create<{ held: Held | null }>(() => ({ held: null }));
const hold = (held: Held | null) => useHeld.setState({ held });

/** A shorter way than this is a click by an unsteady hand. */
const MIN_DISTANCE = 6;
export const RETURN_MS = 160;

function spotAt({ x, y }: Point, spots: ReadonlySet<Spot>): Spot | null {
  let at = document.elementFromPoint(x, y)?.closest('[data-drop]');
  // A pile lies on a player's panel, and pieces lie in a clearing: the innermost that will do.
  while (at) {
    const spot = at.getAttribute('data-drop') ?? '';
    if (spots.has(spot)) return spot;
    at = at.parentElement?.closest('[data-drop]');
  }
  return null;
}

let droppedAt = -1;
/** Whether what followed the first `seen` entries of the log was done by dropping something. */
export const wasDropped = (seen: number): boolean =>
  seen === droppedAt && useRoom.getState().lookingAt === null;

/** Returns how to stop. */
export function listenForDrags(): () => void {
  let pressed: { grab: Grab; start: Point; pointer: number } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const letGo = () => {
    pressed = null;
    const { held } = useHeld.getState();
    if (!held || held.returning) return;
    hold({ ...held, returning: true, over: null, spots: new Set(), at: held.start });
    timer = setTimeout(() => hold(null), RETURN_MS);
  };
  const onDown = (e: PointerEvent) => {
    if (pressed) return letGo(); // a second finger
    if (e.button !== 0 || !e.isPrimary) return;
    const source = (e.target as Element).closest('[data-grab]');
    const thing = source?.getAttribute('data-grab');
    // Fingers scroll the hand instead.
    if (!source || !thing || (e.pointerType === 'touch' && cardOfThing(thing))) return;
    const grab = { thing, from: source.getAttribute('data-from') };
    pressed = { grab, start: { x: e.clientX, y: e.clientY }, pointer: e.pointerId };
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== pressed?.pointer) return;
    const { grab, start } = pressed;
    const at = { x: e.clientX, y: e.clientY };
    const { held } = useHeld.getState();
    if (held && !held.returning) return hold({ ...held, at, over: spotAt(at, held.spots) });
    if (Math.hypot(at.x - start.x, at.y - start.y) < MIN_DISTANCE) return;
    const decision = openDecision();
    const spots = decision && spotsFor(decision, grab);
    if (!decision || !spots?.size) {
      pressed = null;
      return;
    }
    clearTimeout(timer);
    getSelection()?.removeAllRanges();
    const over = spotAt(at, spots);
    hold({ grab, decisionId: decision.id, spots, over, start, at, returning: false });
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pressed?.pointer) return;
    const { held } = useHeld.getState();
    if (!held || held.returning) {
      pressed = null;
      return;
    }
    skipNextClick();
    const decision = openDecision();
    const spot = spotAt({ x: e.clientX, y: e.clientY }, held.spots);
    if (!spot || decision?.id !== held.decisionId) return letGo();
    pressed = null;
    hold(null);
    gesture({ type: 'drop', ids: droppedOn(decision, held.grab, spot) });
    // Not if there is something left to choose.
    const { busy, log } = useRoom.getState();
    droppedAt = busy ? log.length : -1;
  };
  const onCancel = (e: PointerEvent) => {
    if (e.pointerId === pressed?.pointer) letGo();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !useHeld.getState().held) return;
    e.stopPropagation();
    letGo();
  };
  // The browser's own dragging of pictures and links would take over.
  const onNativeDrag = (e: Event) => pressed && e.preventDefault();

  document.addEventListener('pointerdown', onDown);
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onCancel);
  document.addEventListener('dragstart', onNativeDrag);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('blur', letGo);
  // The question can go away while something is held, for example when somebody takes an action back.
  const stopWatching = useRoom.subscribe(() => {
    const { held } = useHeld.getState();
    if (held && !held.returning && openDecision()?.id !== held.decisionId) letGo();
  });
  return () => {
    document.removeEventListener('pointerdown', onDown);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
    document.removeEventListener('dragstart', onNativeDrag);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('blur', letGo);
    stopWatching();
    clearTimeout(timer);
    hold(null);
  };
}

/** Letting go over the thing that was picked up also counts as a click on it. */
function skipNextClick() {
  const skip = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  addEventListener('click', skip, { capture: true, once: true });
  setTimeout(() => removeEventListener('click', skip, { capture: true }));
}
