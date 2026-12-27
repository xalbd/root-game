import { create } from 'zustand';
import {
  type Aim,
  aimAt,
  aimsAt,
  isBesideNumbers,
  isFromMap,
  isPointedAt,
  numberAt,
  unpointed,
} from './aim.ts';
import { cardOfThing, stageOf, type Thing, thingOf } from './choose.ts';
import { amountsOf, droppedOn, type Grab, isOnlyForBoard, type Spot, seatSpot, spotsFor } from './drop.ts';
import { onItsWay } from './onItsWay.ts';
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
/** How many of them, if there is a choice. */
export interface Amount {
  value: number;
  min: number;
  max: number;
  /** Chosen with a key or the wheel, and kept while no number is pointed at. */
  set: number | null;
  /** Whether the player chose `value`. Until then it is all of them, but they don't go without a number. */
  isChosen: boolean;
}
export interface Held {
  grab: Grab;
  decisionId: string;
  spots: ReadonlySet<Spot>;
  over: Spot | null;
  /** The place on the map that it would go to, which stays the same for a moment while the pointer is on its way. */
  aim: Aim;
  /** By a click, so that no button is held down. */
  byClick: boolean;
  /** Not by the player's own hand: the question already is where this goes. So nothing has to be put back. */
  implied: boolean;
  /** The mouse, pen or finger that drags it. */
  pointer: number | null;
  amount: Amount | null;
  /** Put down on `aim`, which stays there until a number is clicked. */
  isDown: boolean;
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
  setAmount(held.amount.value + by);
}
function setAmount(n: number) {
  const { held } = useHeld.getState();
  if (!held?.amount) return;
  const { min, max } = held.amount;
  const value = Math.min(max, Math.max(min, n));
  hold({ ...held, amount: { min, max, value, set: value, isChosen: true } });
}

/** A shorter way than this is a click by an unsteady hand. */
const MIN_DISTANCE = 6;
export const RETURN_MS = 160;
/** Another place takes over only once the pointer rests on it, so that one can cross it on the way to a number. */
const AIM_REST_MS = 100;
const AIM_LEAVE_MS = 250;
const NOWHERE = { x: 0, y: 0 };

/** With the number that is pointed at, or as many as before one was. */
function withNumberAt(held: Held, at: Point): Held {
  if (!held.amount) return held;
  const value = numberAt(at);
  if (value !== null) return { ...held, amount: { ...held.amount, value, isChosen: true } };
  return isBesideNumbers(at) ? held : { ...held, amount: unpointed(held.amount) };
}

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
/** Until they point at a place, nothing the player does is about what is only on its way. */
export const isInHand = (held: Held) => !held.implied || held.aim !== null;
const isSame = (a: Grab, b: Grab) => a.thing === b.thing && a.from === b.from;

/** Returns how to stop. */
export function listenForDrags(): () => void {
  let pressed: {
    grab: Grab | null;
    start: Point;
    pointer: number;
    isTouch: boolean;
    /** A finger there may be moving an enlarged map. */
    isOnMap: boolean;
  } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let aiming: { at: Aim; timer: ReturnType<typeof setTimeout> } | undefined;
  /** Whether the last thing the player used was the keyboard. */
  let byKey = false;
  /** The digits typed just now, for numbers above nine. */
  let typed = { digits: '', at: 0 };
  /** What was chosen before something was picked up. The click that picks it up may choose more. */
  let before = useRoom.getState().draft;

  const stopAiming = () => {
    clearTimeout(aiming?.timer);
    aiming = undefined;
  };
  /** Follows the pointer, or the keyboard, to another place. */
  const aim = (at: Aim) => {
    stopAiming();
    const { held } = useHeld.getState();
    if (canHold(held)) hold(aimAt(held, at));
  };
  const aimSoon = (at: Aim, wait: number) => {
    if (aiming?.at === at) return;
    stopAiming();
    aiming = { at, timer: setTimeout(() => aim(at), wait) };
  };
  const moveTo = (held: Held, at: Point) => {
    if (held.isDown) return hold(withNumberAt(held, at));
    const over = spotAt(at, held.spots);
    const next = { ...held, at, over };
    const pointed = over !== null && aimsAt(held, over) ? over : null;
    if (pointed === null) {
      if (held.aim === null || isPointedAt(held.aim, at)) stopAiming();
      else aimSoon(null, AIM_LEAVE_MS);
      return hold(next);
    }
    if (held.aim !== null && held.aim !== pointed) {
      aimSoon(pointed, AIM_REST_MS);
      return hold(next);
    }
    stopAiming();
    hold(withNumberAt(aimAt(next, pointed), at));
  };

  const letGo = () => {
    pressed = null;
    stopAiming();
    const { held } = useHeld.getState();
    if (!canHold(held)) return;
    if (held.implied) return hold(aimAt({ ...held, over: null }, null));
    hold({ ...held, returning: true, over: null, aim: null, spots: new Set(), at: held.start });
    timer = setTimeout(() => {
      hold(null);
      followDraft();
    }, RETURN_MS);
  };
  /** Also takes back what the click on it chose. */
  const putBack = () => {
    letGo();
    if (useRoom.getState().draft !== before) useRoom.setState({ draft: before });
  };
  /** False if it can't go anywhere. */
  const pickUp = (grab: Grab, start: Point, at: Point, pointer: number | null, implied = false): boolean => {
    const decision = openDecision();
    const spots = decision && spotsFor(decision, grab);
    if (!decision || !spots?.size) return false;
    clearTimeout(timer);
    stopAiming();
    const last = useHeld.getState().held;
    if (!canHold(last) || last.implied) before = useRoom.getState().draft;
    if (!implied) getSelection()?.removeAllRanges();
    const amounts = amountsOf(decision, grab);
    // All of them, as when a hand sweeps up a stack.
    const amount = amounts && { ...amounts, value: amounts.max, set: null, isChosen: false };
    const byClick = pointer === null;
    const over = byClick ? null : spotAt(at, spots);
    const held: Held = {
      grab,
      decisionId: decision.id,
      spots,
      over,
      aim: null,
      implied,
      start,
      at,
      byClick,
      pointer,
      amount,
      isDown: false,
      returning: false,
    };
    hold(over !== null && aimsAt(held, over) ? aimAt(held, over) : held);
    return true;
  };
  const putDown = (held: Held, spot: Spot, at: Point, amount = held.amount?.value) => {
    const decision = openDecision();
    if (decision?.id !== held.decisionId) return letGo();
    pressed = null;
    stopAiming();
    hold(null);
    const ids = droppedOn(decision, held.grab, spot);
    gesture({ type: 'drop', ids, ...(amount === undefined ? {} : { amount }) });
    // Not if there is something left to choose, which is asked right here.
    const { busy, log } = useRoom.getState();
    droppedAt = busy && !held.byClick ? log.length : -1;
    useHeld.setState({ putAt: at });
  };
  /** As many as the number right there says, however fast the pointer came. */
  const putDownAt = (held: Held, spot: Spot, at: Point) => {
    const { amount } = withNumberAt(held, at);
    if (!amount || amount.isChosen || !aimsAt(held, spot)) return putDown(held, spot, at, amount?.value);
    // Never all of them just because nobody said how many.
    pressed = null;
    stopAiming();
    hold({ ...aimAt(held, spot), at, over: spot, byClick: true, pointer: null, isDown: true });
  };
  /** What is on its way is held too, so that the map shows where it can go. */
  const followDraft = () => {
    const { held } = useHeld.getState();
    const decision = openDecision();
    const grab = onItsWay(decision, useRoom.getState().draft);
    const isStill = grab && isSame(grab, held?.grab ?? grab) && held?.decisionId === decision?.id;
    if (canHold(held) && held.implied && !isStill) {
      stopAiming();
      hold(null);
    }
    if (grab && !useHeld.getState().held) pickUp(grab, NOWHERE, NOWHERE, null, true);
  };
  const pressedAt = (target: Element, at: Point) => {
    if (target.closest('[data-on-the-spot]')) return;
    // The question stays where it is while its cards or items are being chosen.
    if (useHeld.getState().putAt && isOneOfSeveral(target)) return;
    if (target.closest('[data-drop^="clearing:"]') && isWaitingForButton()) return;
    useHeld.setState({ putAt: target.closest('[data-part="actions"]') ? null : at });
  };
  /** A piece on the map that can only go to its player's board, such as a relic, says enough by itself. */
  const goesToBoard = (grab: Grab): boolean => {
    const decision = openDecision();
    if (!decision || !isFromMap({ grab }) || !isOnlyForBoard(decision, grab)) return false;
    gesture({ type: 'drop', ids: droppedOn(decision, grab, seatSpot(decision.seat)) });
    return true;
  };
  /** A click while something is held, or on something that can be. */
  const onPress = (e: PointerEvent, grab: Grab | null, start: Point) => {
    const at = { x: e.clientX, y: e.clientY };
    const { held: inHand } = useHeld.getState();
    const spot = canHold(inHand) ? spotAt(at, inHand.spots) : null;
    if (inHand && spot) {
      skipNextClick();
      // Below the numbers there is nothing to choose.
      if (inHand.amount && isBesideNumbers(at)) return;
      // A second click on where it was put down takes that back.
      if (inHand.isDown && spot === inHand.aim && numberAt(at) === null) return aim(null);
      pressedAt(e.target as Element, at);
      return putDownAt(inHand, spot, at);
    }
    const held = inHand?.implied ? null : inHand;
    // It is on its way already.
    if (inHand?.implied && grab && isSame(grab, inHand.grab)) return skipNextClick();
    // Then a click only chooses it, and the question stays where it is.
    if (grab && !canHold(held) && isPartOfAnswer(grab)) return;
    pressedAt(e.target as Element, at);
    if (grab && !canHold(held) && isOnlyInTheWay(grab)) return;
    if (canHold(held)) {
      if (grab && isSame(grab, held.grab)) {
        skipNextClick();
        return putBack();
      }
      if (!grab) {
        // Buttons still work.
        const target = e.target as Element;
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
    if (grab && !canHold(held) && goesToBoard(grab)) return skipNextClick();
    // The click goes on, to say what else can be done with it.
    if (grab) pickUp(grab, start, at, null);
  };

  const onDown = (e: PointerEvent) => {
    byKey = false;
    if (pressed) {
      // A second finger enlarges the map, while what was clicked waits.
      if (!useHeld.getState().held?.byClick) return letGo();
      pressed = null;
      return;
    }
    if (e.button !== 0 || !e.isPrimary) return;
    pressed = {
      grab: grabAt(e.target),
      start: { x: e.clientX, y: e.clientY },
      pointer: e.pointerId,
      isTouch: e.pointerType === 'touch',
      isOnMap: (e.target as Element | null)?.closest?.('[data-map]') != null,
    };
  };
  const onMove = (e: PointerEvent) => {
    const at = { x: e.clientX, y: e.clientY };
    const { held } = useHeld.getState();
    // What is only on its way can still be dragged, and then Escape puts it back.
    const isDragOfIt = canHold(held) && held.implied && !!pressed?.grab && isSame(pressed.grab, held.grab);
    if (canHold(held) && held.byClick && pressed?.isTouch && pressed.isOnMap && !isDragOfIt) {
      const { start } = pressed;
      if (Math.hypot(at.x - start.x, at.y - start.y) >= MIN_DISTANCE) pressed = null;
      return;
    }
    if (canHold(held) && !isDragOfIt && (held.byClick || e.pointerId === pressed?.pointer))
      return moveTo(held, at);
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
    if (spot) putDownAt(held, spot, at);
    else letGo();
  };
  const onCancel = (e: PointerEvent) => {
    if (e.pointerId === pressed?.pointer) letGo();
  };
  /** With the keyboard, the place that has the focus is the one pointed at. */
  const onFocus = (e: FocusEvent) => {
    const { held } = useHeld.getState();
    if (!byKey || !canHold(held) || !held.byClick) return;
    const spot = (e.target as Element).closest('[data-drop]')?.getAttribute('data-drop') ?? '';
    aim(held.spots.has(spot) && aimsAt(held, spot) ? spot : null);
    // It is a slider then, which starts at all of them.
    changeAmount(0);
  };
  /** Returns whether the key was for the number of whatever goes to the place in focus. */
  const onAimKey = (e: KeyboardEvent, held: Held): boolean => {
    if (held.aim === null || !(e.target instanceof Element)) return false;
    const isThere = e.target.closest('[data-drop]')?.getAttribute('data-drop') === held.aim;
    if (!isThere && !held.isDown) return false;
    if (e.key === 'Enter' || e.key === ' ') {
      if (held.amount && !held.amount.isChosen) return true;
      const { left, bottom } = e.target.getBoundingClientRect();
      putDown(held, held.aim, { x: left, y: bottom });
      return true;
    }
    if (!held.amount) return false;
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (by) changeAmount(by);
    if (!/^\d$/.test(e.key)) return by !== undefined;
    const digits = e.timeStamp - typed.at < 900 ? typed.digits + e.key : e.key;
    typed = { digits: Number(digits) > held.amount.max ? e.key : digits, at: e.timeStamp };
    if (Number(typed.digits) >= held.amount.min) setAmount(Number(typed.digits));
    return true;
  };
  const onKey = (e: KeyboardEvent) => {
    byKey = true;
    const { held } = useHeld.getState();
    if (canHold(held) && onAimKey(e, held)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof Element) {
      const { left, bottom } = e.target.getBoundingClientRect();
      pressedAt(e.target, { x: left, y: bottom });
    }
    if (!canHold(held)) return;
    if (isInHand(held) && (e.key === '+' || e.key === '-')) return changeAmount(e.key === '+' ? 1 : -1);
    if (e.key !== 'Escape') return;
    // First only the numbers go. A drag ends at once, and so does what was put down.
    const isAiming = held.byClick && held.aim !== null && (held.implied || !held.isDown);
    if (!isAiming && held.implied) return;
    e.stopPropagation();
    if (isAiming) aim(null);
    else putBack();
  };
  const onWheel = (e: WheelEvent) => {
    const { held } = useHeld.getState();
    if (!held?.amount || !isInHand(held)) return;
    e.preventDefault();
    if (e.deltaY !== 0) changeAmount(e.deltaY < 0 ? 1 : -1);
  };
  // The browser's own dragging of pictures and links would take over, and Safari selects text along the way.
  const onNativeDrag = (e: Event) => pressed?.grab && e.preventDefault();

  document.addEventListener('pointerdown', onDown);
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onCancel);
  document.addEventListener('dragstart', onNativeDrag);
  document.addEventListener('selectstart', onNativeDrag);
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('focusin', onFocus);
  document.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('blur', letGo);
  // The question can go away while something is held, for example when somebody takes an action back.
  const stopWatching = useRoom.subscribe(() => {
    const { held } = useHeld.getState();
    if (canHold(held) && !held.implied && openDecision()?.id !== held.decisionId) letGo();
    followDraft();
  });
  return () => {
    document.removeEventListener('pointerdown', onDown);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
    document.removeEventListener('dragstart', onNativeDrag);
    document.removeEventListener('selectstart', onNativeDrag);
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('focusin', onFocus);
    document.removeEventListener('wheel', onWheel);
    window.removeEventListener('blur', letGo);
    stopWatching();
    clearTimeout(timer);
    stopAiming();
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
