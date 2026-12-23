import { create } from 'zustand';
import { cardOfThing, stageOf, type Thing, thingOf } from './choose.ts';
import { amountsOf, droppedOn, type Grab, type Spot, spotsFor } from './drop.ts';
import { gesture, openDecision, useRoom } from './store.ts';

/*
 * Picking things up with a mouse, pen or finger: by dragging them, or by clicking them and then the place where they
 * go. Whatever can be held has `data-grab` and wherever it can go has `data-drop`, from the hooks in ui/useDrag.ts.
 * Nobody else is told that something is being held.
 */

export interface Point {
  x: number;
  y: number;
}
export interface Held {
  grab: Grab;
  decisionId: string;
  spots: ReadonlySet<Spot>;
  over: Spot | null;
  /** By a click, so that no button is held down. */
  byClick: boolean;
  /** The mouse, pen or finger that drags it. */
  pointer: number | null;
  /** How many of them, if there is a choice. */
  amount: { value: number; min: number; max: number } | null;
  /** Where it was picked up, on the screen. */
  start: Point;
  at: Point;
  /** Let go where it can't be, and on its way to where it was. */
  returning: boolean;
}
interface Holding {
  held: Held | null;
  /** Where the player just clicked or put something down, to ask there what is still open. Null for the list of buttons. */
  putAt: Point | null;
}
export const useHeld = create<Holding>(() => ({ held: null, putAt: null }));
const hold = (held: Held | null) => useHeld.setState({ held });

export function changeAmount(by: number) {
  const { held } = useHeld.getState();
  if (!held?.amount) return;
  const { value, min, max } = held.amount;
  hold({ ...held, amount: { min, max, value: Math.min(max, Math.max(min, value + by)) } });
}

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

const canHold = (held: Held | null): held is Held => held !== null && !held.returning;
const grabAt = (target: EventTarget | null): Grab | null => {
  const source = (target as Element | null)?.closest('[data-grab]');
  const thing = source?.getAttribute('data-grab');
  return thing ? { thing, from: source?.getAttribute('data-from') ?? null } : null;
};
/** Whether it is one of those to choose from for an action that was chosen before, such as a card to give or an item to pay with. */
function isPartOfAnswer({ thing }: Grab): boolean {
  const decision = openDecision();
  const { draft } = useRoom.getState();
  if (!decision || draft.decisionId !== decision.id || draft.steps.length === 0) return false;
  const stage = stageOf(decision, draft);
  if (stage.at === 'spread') return stage.spread.some((s) => s.thing === thing);
  // Pieces are different: what comes next is where to put them.
  if (stage.at !== 'choose' || !/^(card|item):/.test(thing)) return false;
  return stage.choices.some(({ picks }) => picks[stage.facet] === thing);
}
/** Whether it stands in the way of a click on its clearing, for an action that was chosen before and doesn't move it. */
function isOnlyInTheWay({ thing, from }: Grab): boolean {
  const decision = openDecision();
  const { draft } = useRoom.getState();
  if (!from || !/^(clearing|forest):/.test(from) || !decision) return false;
  if (draft.decisionId !== decision.id || draft.steps.length === 0) return false;
  const stage = stageOf(decision, draft);
  const options =
    stage.at === 'choose' ? stage.choices.flatMap((c) => c.options) : 'option' in stage ? [stage.option] : [];
  return (
    options.length > 0 &&
    !options.some((o) => o.subject && thingOf(o.subject) === thing && o.from && thingOf(o.from) === from)
  );
}
/** Whether all that is left is a yes or a number, which no click on the map can give. */
function isWaitingForButton(): boolean {
  const decision = openDecision();
  const { draft } = useRoom.getState();
  if (!decision || draft.decisionId !== decision.id || draft.steps.length === 0) return false;
  return ['confirm', 'amount'].includes(stageOf(decision, draft).at);
}
/** Whether it is one of the things to choose together. */
function isOneOfSeveral(target: Element): boolean {
  const thing = target.closest('[data-grab], [data-card]');
  const decision = openDecision();
  const { draft } = useRoom.getState();
  if (!thing || !decision || draft.decisionId !== decision.id || draft.steps.length === 0) return false;
  const stage = stageOf(decision, draft);
  const name = thing.getAttribute('data-grab') ?? thing.getAttribute('data-card');
  return stage.at === 'spread' && stage.spread.some((s) => s.thing === name);
}
const isSame = (a: Grab, b: Grab) => a.thing === b.thing && a.from === b.from;

/** Returns how to stop. */
export function listenForDrags(): () => void {
  let pressed: { grab: Grab | null; start: Point; pointer: number; isTouch: boolean } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** What was chosen before something was picked up. The click that picks it up may choose more. */
  let before = useRoom.getState().draft;

  const letGo = () => {
    pressed = null;
    const { held } = useHeld.getState();
    if (!canHold(held)) return;
    hold({ ...held, returning: true, over: null, spots: new Set(), at: held.start });
    timer = setTimeout(() => hold(null), RETURN_MS);
  };
  /** Also takes back what the click on it chose. */
  const putBack = () => {
    letGo();
    if (useRoom.getState().draft !== before) useRoom.setState({ draft: before });
  };
  /** False if it can't go anywhere. */
  const pickUp = (grab: Grab, start: Point, at: Point, pointer: number | null): boolean => {
    const decision = openDecision();
    const spots = decision && spotsFor(decision, grab);
    if (!decision || !spots?.size) return false;
    clearTimeout(timer);
    if (!canHold(useHeld.getState().held)) before = useRoom.getState().draft;
    getSelection()?.removeAllRanges();
    const amounts = amountsOf(decision, grab);
    // All of them, as when a hand sweeps up a stack.
    const amount = amounts && { ...amounts, value: amounts.max };
    const byClick = pointer === null;
    const over = byClick ? null : spotAt(at, spots);
    hold({
      grab,
      decisionId: decision.id,
      spots,
      over,
      start,
      at,
      byClick,
      pointer,
      amount,
      returning: false,
    });
    return true;
  };
  const putDown = (held: Held, spot: Spot, at: Point) => {
    const decision = openDecision();
    if (decision?.id !== held.decisionId) return letGo();
    pressed = null;
    hold(null);
    const amount = held.amount?.value;
    const ids = droppedOn(decision, held.grab, spot);
    gesture({ type: 'drop', ids, ...(amount === undefined ? {} : { amount }) });
    // Not if there is something left to choose, which is asked right here.
    const { busy, log } = useRoom.getState();
    droppedAt = busy && !held.byClick ? log.length : -1;
    useHeld.setState({ putAt: at });
  };
  const pressedAt = (target: Element, at: Point) => {
    if (target.closest('[data-on-the-spot]')) return;
    // The question stays where it is while its cards or items are being chosen.
    if (useHeld.getState().putAt && isOneOfSeveral(target)) return;
    if (target.closest('[data-drop^="clearing:"]') && isWaitingForButton()) return;
    useHeld.setState({ putAt: target.closest('[data-part="actions"]') ? null : at });
  };
  /** A click while something is held, or on something that can be. */
  const onPress = (e: PointerEvent, grab: Grab | null, start: Point) => {
    const at = { x: e.clientX, y: e.clientY };
    const { held } = useHeld.getState();
    // Then a click only chooses it, and the question stays where it is.
    if (grab && !canHold(held) && isPartOfAnswer(grab)) return;
    pressedAt(e.target as Element, at);
    if (grab && !canHold(held) && isOnlyInTheWay(grab)) return;
    if (canHold(held)) {
      const spot = spotAt(at, held.spots);
      if (spot) {
        skipNextClick();
        return putDown(held, spot, at);
      }
      if (grab && isSame(grab, held.grab)) {
        skipNextClick();
        return putBack();
      }
      if (!grab) {
        // Buttons still work, and the tag beside what is held has some of its own.
        const target = e.target as Element;
        if (target.closest('[data-holding]')) return;
        if (target.closest('button, a, input, summary')) return letGo();
        // It can't go there, so it stays in hand, and the question says why.
        const clearing = target.closest('[data-drop^="clearing:"]')?.getAttribute('data-drop')?.split('/')[0];
        if (clearing) {
          skipNextClick();
          return useRoom.setState(({ draft }) => ({ draft: { ...draft, wrong: clearing as Thing } }));
        }
        skipNextClick();
        return putBack();
      }
    }
    // The click goes on, to say what else can be done with it.
    if (grab) pickUp(grab, start, at, null);
  };

  const onDown = (e: PointerEvent) => {
    if (pressed) return letGo(); // a second finger
    if (e.button !== 0 || !e.isPrimary) return;
    pressed = {
      grab: grabAt(e.target),
      start: { x: e.clientX, y: e.clientY },
      pointer: e.pointerId,
      isTouch: e.pointerType === 'touch',
    };
  };
  const onMove = (e: PointerEvent) => {
    const at = { x: e.clientX, y: e.clientY };
    const { held } = useHeld.getState();
    if (canHold(held) && (held.byClick || e.pointerId === pressed?.pointer))
      return hold({ ...held, at, over: spotAt(at, held.spots) });
    if (e.pointerId !== pressed?.pointer) return;
    const { grab, start, isTouch } = pressed;
    if (Math.hypot(at.x - start.x, at.y - start.y) < MIN_DISTANCE) return;
    // Fingers scroll the hand instead.
    if (!grab || (isTouch && cardOfThing(grab.thing)) || !pickUp(grab, start, at, e.pointerId))
      pressed = null;
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pressed?.pointer) return;
    const { grab, start } = pressed;
    const { held } = useHeld.getState();
    if (!canHold(held) || held.byClick) {
      pressed = null;
      return onPress(e, grab, start);
    }
    skipNextClick();
    const at = { x: e.clientX, y: e.clientY };
    const spot = spotAt(at, held.spots);
    if (spot) putDown(held, spot, at);
    else letGo();
  };
  const onCancel = (e: PointerEvent) => {
    if (e.pointerId === pressed?.pointer) letGo();
  };
  const onKey = (e: KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof Element) {
      const { left, bottom } = e.target.getBoundingClientRect();
      pressedAt(e.target, { x: left, y: bottom });
    }
    if (!canHold(useHeld.getState().held)) return;
    if (e.key === '+' || e.key === '-') return changeAmount(e.key === '+' ? 1 : -1);
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    putBack();
  };
  const onWheel = (e: WheelEvent) => {
    if (!useHeld.getState().held?.amount) return;
    e.preventDefault();
    if (e.deltaY !== 0) changeAmount(e.deltaY < 0 ? 1 : -1);
  };
  // The browser's own dragging of pictures and links would take over.
  const onNativeDrag = (e: Event) => pressed?.grab && e.preventDefault();

  document.addEventListener('pointerdown', onDown);
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onCancel);
  document.addEventListener('dragstart', onNativeDrag);
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('blur', letGo);
  // The question can go away while something is held, for example when somebody takes an action back.
  const stopWatching = useRoom.subscribe(() => {
    const { held } = useHeld.getState();
    if (canHold(held) && openDecision()?.id !== held.decisionId) letGo();
  });
  return () => {
    document.removeEventListener('pointerdown', onDown);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
    document.removeEventListener('dragstart', onNativeDrag);
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('wheel', onWheel);
    window.removeEventListener('blur', letGo);
    stopWatching();
    clearTimeout(timer);
    useHeld.setState({ held: null, putAt: null });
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
