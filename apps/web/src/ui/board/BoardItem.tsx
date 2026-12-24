import type { HeldItem, Seat } from '@root/engine';
import { marksFor, mentions, noMarks, thingOf } from '../../lib/choose.ts';
import { useHeld } from '../../lib/drag.ts';
import { itemName } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { ChosenMark, DamageMark, ItemIcon } from '../icons.tsx';
import { useLookingOnly } from '../lookingOnly.ts';
import { useIsCost } from '../useCosts.ts';
import { useDrop, useGrab } from '../useDrag.ts';
import { useAsked } from './useAsked.ts';

/** An item on its player's own board. One that is face up is picked up to do what it is for. */
export function BoardItem({
  seat,
  held,
  className = 'size-8.5',
  isSmall = false,
}: {
  seat: Seat;
  held: HeldItem;
  className?: string;
  /** Right beside a heading, which its edge must not cover. */
  isSmall?: boolean;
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

  const isBegun = draft.steps.length > 0 || marks.amounts.size > 0;
  const isUseful = isReady && !isBegun && !!decision?.options.some((o) => mentions(o, thing));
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
      data-item={id}
      data-cost={isCost || undefined}
      className={`board-piece board-item relative ${isSmall ? 'board-item-small' : ''} ${can && !isChosen ? 'board-piece-can' : ''} ${isChosen ? 'board-piece-on' : ''} ${isHeld ? 'opacity-35' : ''}`}
      onClick={() => (can || isChosen) && gesture({ type: 'thing', thing })}
    >
      <ItemIcon item={item} className={`${className} ${exhausted ? 'item-down' : ''}`} />
      {damaged && <DamageMark />}
      {isChosen && <ChosenMark {...(isSmall && { className: '-right-1.5 -bottom-1.5 size-3.5' })} />}
    </button>
  );
}
