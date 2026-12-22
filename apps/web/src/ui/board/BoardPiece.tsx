import type { FactionId, Seat, Subject } from '@root/engine';
import { mentions, thingOf } from '../../lib/choose.ts';
import { useHeld } from '../../lib/drag.ts';
import { gesture } from '../../lib/store.ts';
import { useLookingOnly } from '../lookingOnly.ts';
import { PieceIcon } from '../PieceIcon.tsx';
import { PlayerMark } from '../PlayerMark.tsx';
import { useGrab } from '../useDrag.ts';
import { useAsked } from './useAsked.ts';

interface Props {
  seat: Seat;
  faction: FactionId;
  piece: 'warrior' | { kind: 'building' | 'token'; name: string };
  /** In words, such as "Workshop, costs 2 wood, scores 2 points". */
  label: string;
  /** How many there are, if that needs saying. */
  count?: number;
  className?: string;
}

/** A piece on its own faction board. It can be picked up whenever there is somewhere on the map for it. */
export function BoardPiece({ seat, faction, piece, label, count, className = 'size-9' }: Props) {
  const { decision, draft } = useAsked();
  const subject: Subject =
    piece === 'warrior' ? { type: 'warrior', seat } : { type: 'piece', seat, ...piece };
  const thing = thingOf(subject);
  const from = thingOf({ at: 'supply', seat });
  const looking = useLookingOnly();
  const grab = useGrab(thing, from);
  const isHeld = useHeld(({ held }) => held?.grab.thing === thing && held.grab.from === from);
  const fromHere = decision?.options.filter((o) => o.from?.at === 'supply' && mentions(o, thing)) ?? [];
  const can = fromHere.length > 0;
  const isChosen = draft.look === thing || draft.steps.some((s) => s.subject === thing);
  return (
    <button
      type="button"
      {...grab}
      disabled={looking}
      aria-label={label}
      aria-disabled={!can}
      aria-pressed={can ? isChosen : undefined}
      title={label}
      className={`board-piece relative ${can ? 'board-piece-can' : ''} ${isHeld ? 'opacity-35' : ''}`}
      onClick={() => can && gesture({ type: 'thing', thing })}
    >
      {piece === 'warrior' ? (
        <PlayerMark faction={faction} className={className} />
      ) : (
        <PieceIcon faction={faction} {...piece} className={className} />
      )}
      {count !== undefined && (
        <span className="absolute -right-1.5 -bottom-1 rounded-full bg-ink px-1.5 text-xs font-semibold text-panel tabular-nums">
          {count}
        </span>
      )}
    </button>
  );
}
