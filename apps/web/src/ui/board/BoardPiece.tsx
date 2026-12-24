import type { FactionId, Seat, Subject } from '@root/engine';
import { mentions, thingOf } from '../../lib/choose.ts';
import { useHeld } from '../../lib/drag.ts';
import { gesture } from '../../lib/store.ts';
import { ChosenMark } from '../icons.tsx';
import { useLookingOnly } from '../lookingOnly.ts';
import { PieceIcon } from '../PieceIcon.tsx';
import { useGrab } from '../useDrag.ts';
import { WoodenIcon } from '../Wooden.tsx';
import { useAsked } from './useAsked.ts';

/** From how many pieces on another one shows behind the first, so that few and many can be told apart at a glance. */
const CROWD = [2, 6, 12];
/** Between warriors, in pixels. */
const ROW_STEP = 5;
/** From the back to the front. */
const behindFirst = (count: number) => CROWD.flatMap((from, i) => (count >= from ? [i + 1] : [])).reverse();

interface Props {
  seat: Seat;
  faction: FactionId;
  piece: 'warrior' | { kind: 'warrior' | 'building' | 'token'; name: string };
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
  const behind = behindFirst(count ?? 1);
  const icon =
    piece === 'warrior' ? (
      <WoodenIcon faction={faction} className={className} />
    ) : piece.kind === 'warrior' ? (
      <WoodenIcon faction={faction} isChampion className={className} />
    ) : (
      <PieceIcon faction={faction} kind={piece.kind} name={piece.name} className={className} />
    );
  return (
    <button
      type="button"
      {...grab}
      disabled={looking}
      aria-label={label}
      aria-disabled={!can}
      aria-pressed={can ? isChosen : undefined}
      title={label}
      className={`board-piece relative ${can && isChosen ? 'board-piece-on' : can ? 'board-piece-can' : ''} ${isHeld ? 'opacity-35' : ''}`}
      style={piece === 'warrior' ? { marginLeft: ROW_STEP * behind.length } : undefined}
      onClick={() => can && gesture({ type: 'thing', thing })}
    >
      {behind.map((n) => (
        <span
          key={n}
          className="absolute inset-0"
          style={{
            // Warriors stand in a row, and tokens lie on a pile.
            transform:
              piece === 'warrior'
                ? `translate(${-ROW_STEP * n}px, ${-n}px)`
                : `translate(${3 * n}px, ${-3 * n}px)`,
            filter: `brightness(${1 - n * 0.13})`,
          }}
        >
          {icon}
        </span>
      ))}
      <span className={`relative block ${count === 0 ? 'opacity-35' : ''}`}>{icon}</span>
      {count !== undefined && (
        <span className="absolute -right-1.5 -bottom-1 rounded-full bg-ink px-1.5 text-xs font-semibold text-panel tabular-nums">
          {count}
        </span>
      )}
      {can && isChosen && <ChosenMark />}
    </button>
  );
}
