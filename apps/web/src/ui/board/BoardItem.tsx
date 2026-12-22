import type { HeldItem, Seat } from '@root/engine';
import { marksFor, mentions, noMarks, thingOf } from '../../lib/choose.ts';
import { useHeld } from '../../lib/drag.ts';
import { itemName } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { ItemIcon } from '../icons.tsx';
import { useLookingOnly } from '../lookingOnly.ts';
import { useIsCost } from '../useCosts.ts';
import { useDrop, useGrab } from '../useDrag.ts';
import { useAsked } from './useAsked.ts';

/** An item on its player's own board. One that is face up is picked up to do what it is for. */
export function BoardItem({
  seat,
  held,
  className = 'size-8.5',
}: {
  seat: Seat;
  held: HeldItem;
  className?: string;
}) {
  const { id, item, exhausted, damaged } = held;
  const isReady = !exhausted && !damaged;
  const thing = thingOf({ type: 'item', id, item });
  const from = thingOf({ at: 'items', seat });
  const { decision, draft } = useAsked();
  const marks = decision ? marksFor(decision, draft) : noMarks;
  const looking = useLookingOnly();
  const grab = useGrab(thing, from);
  const drop = useDrop(thing);
  const isHeld = useHeld(({ held: h }) => h?.grab.thing === thing && h.grab.from === from);
  const isCost = useIsCost(thing, from);

  const isUseful = isReady && draft.steps.length === 0 && !!decision?.options.some((o) => mentions(o, thing));
  const can = isUseful || marks.legal.has(thing);
  const isChosen = marks.chosen.has(thing) || (marks.amounts.get(thing)?.value ?? 0) > 0;
  const label = [itemName(item), exhausted && 'face down', damaged && 'damaged'].filter(Boolean).join(', ');
  return (
    <button
      type="button"
      {...(isReady ? grab : {})}
      {...drop}
      disabled={looking}
      aria-label={label}
      aria-disabled={!can && !isChosen}
      aria-pressed={can || isChosen ? isChosen : undefined}
      title={label}
      data-cost={isCost || undefined}
      className={`board-piece board-item relative ${can ? 'board-piece-can' : ''} ${isChosen ? 'board-item-on' : ''} ${isHeld ? 'opacity-35' : ''}`}
      onClick={() => (can || isChosen) && gesture({ type: 'thing', thing })}
    >
      <ItemIcon item={item} className={`${className} ${exhausted ? 'opacity-45 grayscale' : ''}`} />
      {damaged && (
        <svg viewBox="0 0 10 10" className="absolute inset-0 size-full" aria-hidden="true">
          <path d="M1 9l8-8" stroke="#b3261e" strokeWidth={1.2} />
        </svg>
      )}
    </button>
  );
}
