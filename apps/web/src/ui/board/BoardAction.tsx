import type { Unavailable } from '@root/engine';
import { type ReactNode, useId } from 'react';
import type { Explained } from '../../factions/types.ts';
import { isNextStep, type Thing, thingOf } from '../../lib/choose.ts';
import { actionSpot } from '../../lib/drop.ts';
import { gesture } from '../../lib/store.ts';
import { useLookingOnly } from '../lookingOnly.ts';
import { useDrop } from '../useDrag.ts';
import { useExplained } from './boardFaction.ts';
import { type Order, Step } from './Step.tsx';
import { useAction, useAsked } from './useAsked.ts';

const pick = (picks: { action: string } | { id: string }) => {
  gesture({ type: 'cancel' });
  gesture({ type: 'pick', picks, isBrief: 'action' in picks });
};

/**
 * An action printed on a faction board. Black on white can be used now, solid black is being done, and faded can't be
 * done. Pointing at it says what it does, and why it can't be done. A card for it can be put on it.
 */
export function BoardAction({
  action,
  children,
  className = '',
  place,
  note,
  step,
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
}) {
  const { options, why, isChosen: isActionChosen } = useAction(action);
  const { decision, draft } = useAsked();
  const drop = useDrop(actionSpot(action));
  const tip = useId();
  const explained = useExplained(action);
  const looking = useLookingOnly();
  const isPlace = place !== undefined && !!decision?.options.some((o) => o.to && thingOf(o.to) === place);
  const isChosen = isPlace ? draft.steps.some((s) => s.to === place) : isActionChosen;
  const can = options.length > 0 || isPlace;
  const reason = can ? undefined : why;
  if (looking) {
    return (
      <span className={`group/tip relative flex ${className}`}>
        {step && <Step order={step} />}
        <span className="board-action board-action-printed flex-1">{children}</span>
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
        {children}
      </button>
      {(reason || note || explained) && <Tip {...{ id: tip, reason, note, explained }} />}
    </span>
  );
}

/** Why it can't be done comes at once. What it does waits a moment, so as not to be in the way of who knows. */
function Tip({
  id,
  reason,
  note,
  explained,
}: {
  id: string;
  reason?: Unavailable;
  note?: string;
  explained?: Explained;
}) {
  return (
    <span id={id} role="tooltip" className={`board-tip ${reason || note ? '' : 'board-tip-late'}`}>
      {note && <span className="block">{note}</span>}
      {reason && <TipLine text={reason.reason} law={reason.lawRef} />}
      {explained && (
        <span className={reason || note ? 'font-normal text-muted' : ''}>
          <TipLine {...explained} />
        </span>
      )}
    </span>
  );
}

const TipLine = ({ text, law }: Explained) => (
  <span className="block">
    {text} {/^\d/.test(law) && <span className="whitespace-nowrap opacity-80">(Law {law})</span>}
  </span>
);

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
      {label}
    </button>
  ));
}
