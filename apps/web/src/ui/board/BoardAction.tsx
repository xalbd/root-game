import { type ReactNode, use, useId } from 'react';
import { isNextStep, type Thing, thingOf } from '../../lib/choose.ts';
import { actionSpot } from '../../lib/drop.ts';
import { gesture } from '../../lib/store.ts';
import { useLookingOnly } from '../lookingOnly.ts';
import { useDrop } from '../useDrag.ts';
import { WithPlaces } from '../WithPlaces.tsx';
import { useExplained } from './boardFaction.ts';
import { NotNow } from './Phase.tsx';
import { type Order, Step } from './Step.tsx';
import { Tip } from './Tip.tsx';
import { useAction, useAsked } from './useAsked.ts';

const pick = (picks: { action: string } | { id: string }) => {
  gesture({ type: 'cancel' });
  gesture({ type: 'pick', picks, isBrief: 'action' in picks });
};

/**
 * An action printed on a faction board. Black on white can be used now, solid black is being done, and faded can't be
 * done. What it does stands after its name, as in print. Pointing at it says that at length, and why it can't be done.
 * A card for it can be put on it.
 */
export function BoardAction({
  action,
  children,
  className = '',
  place,
  note,
  step,
  isBrief = false,
}: {
  action: string;
  children: ReactNode;
  className?: string;
  /** Where a card can be put at other times. The place around this button says so itself. */
  place?: Thing;
  /** What to know before choosing it. */
  note?: string | undefined;
  /** Its place in the order of this part of the turn, where the printed board numbers it. */
  step?: Order;
  /** What it does is printed elsewhere on the board. */
  isBrief?: boolean;
}) {
  const notNow = use(NotNow);
  const asked = useAction(action);
  // A card can let a player do the same in another part of their turn, but then it isn't this.
  const {
    options,
    why,
    isChosen: isActionChosen,
  } = notNow ? { ...asked, options: [], isChosen: false } : asked;
  const { decision, draft } = useAsked();
  const drop = useDrop(actionSpot(action));
  const tip = useId();
  const explained = useExplained(action);
  const looking = useLookingOnly();
  const face =
    explained?.brief && !isBrief ? (
      <span className="board-says">
        <span className="board-name">{children}</span> {/* The tip says it all to screen readers. */}
        <span aria-hidden="true" className="board-brief">
          {explained.brief}
        </span>
      </span>
    ) : (
      children
    );
  const isPlace = place !== undefined && !!decision?.options.some((o) => o.to && thingOf(o.to) === place);
  const isChosen = isPlace ? draft.steps.some((s) => s.to === place) : isActionChosen;
  const can = options.length > 0 || isPlace;
  const reason = can ? undefined : why;
  if (looking) {
    return (
      <span className={`group/tip relative flex ${className}`}>
        {step && <Step order={step} />}
        <span className="board-action board-action-printed flex-1">{face}</span>
        {explained && <Tip id={tip} explained={explained} />}
      </span>
    );
  }
  return (
    <span className={`group/tip relative flex ${className}`}>
      {step && <Step order={step} />}
      <button
        type="button"
        {...(place === undefined ? drop : {})}
        aria-disabled={!can}
        aria-pressed={isChosen}
        aria-describedby={reason || note || explained ? tip : undefined}
        className={`board-action flex-1 ${isChosen ? 'board-action-on' : can ? 'board-action-can' : ''}`}
        onClick={() => {
          if (isChosen) gesture({ type: 'cancel' });
          else if (isPlace) gesture({ type: 'thing', thing: place });
          else if (can) pick({ action });
        }}
      >
        {face}
      </button>
      {(reason || note || explained) && <Tip {...{ id: tip, reason, note, explained }} />}
    </span>
  );
}

/** Whatever goes on with the turn without doing anything else, such as ending it. */
export function MoveOn({
  idle,
  isTurn,
}: {
  /** Shown faded while it can't be used. Without it, there is nothing then. */
  idle?: string;
  /** Whether it is this player's turn, and the part of it that this belongs to. */
  isTurn: boolean;
}) {
  const { decision } = useAsked();
  const looking = useLookingOnly();
  if (looking) return null;
  const ways = (isTurn && decision?.options.filter((o) => isNextStep(decision, o.action))) || [];
  if (ways.length === 0) {
    if (!idle) return null;
    return (
      <button type="button" aria-disabled="true" className="board-action px-3">
        {idle}
      </button>
    );
  }
  return ways.map(({ id, label }) => (
    <button key={id} type="button" className="board-action board-action-on px-3" onClick={() => pick({ id })}>
      <WithPlaces text={label} />
    </button>
  ));
}
