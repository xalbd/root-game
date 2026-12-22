import type { SeatView } from '@root/engine';
import { PieceIcon } from '../PieceIcon.tsx';
import { BoardPiece } from './BoardPiece.tsx';

interface Props {
  seat: SeatView;
  piece: { kind: 'building' | 'token'; name: string };
  /** What the next piece is and does, such as "Workshop: costs 2 wood, scores 2 points". */
  label: string;
  points: number;
  state: 'used' | 'next' | 'later';
  /** Once it is uncovered, its player draws one card more. */
  extraCard?: boolean;
  /** Its points are the ones that count now. */
  isCurrent?: boolean;
}

/** One space of a track. Its piece leaves for the map, and uncovers what is printed below. */
export function TrackSpace({
  seat,
  piece,
  label,
  points,
  state,
  extraCard = false,
  isCurrent = false,
}: Props) {
  return (
    <span className="board-slot relative mx-auto grid size-10.5 place-content-center" title={label}>
      {state === 'used' && (
        <span
          className={`grid size-7 place-content-center rounded-full border-2 border-[#8c6a2e] text-xs font-bold ${isCurrent ? 'bg-[#ffe08a] text-[#23201a]' : ''}`}
        >
          <span className="sr-only">On the map, </span>+{points}
        </span>
      )}
      {state === 'next' && <BoardPiece seat={seat.seat} faction={seat.faction} piece={piece} label={label} />}
      {state === 'later' && <PieceIcon faction={seat.faction} {...piece} className="size-9" />}
      {state !== 'used' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-1.5 -bottom-1 rounded-full border border-[#8c6a2e] bg-[#fffdf8] px-1 text-[0.625rem] leading-3.5 font-bold text-[#23201a]"
        >
          +{points}
        </span>
      )}
      {extraCard && <ExtraCardMark />}
    </span>
  );
}

export const spaceState = (index: number, used: number) =>
  index < used ? 'used' : index === used ? 'next' : 'later';

/** Printed where a piece that leaves lets its player draw one card more. */
export const ExtraCardMark = () => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute -top-1 -right-1 h-3.5 w-2.5 rounded-xs border-2 border-[#7a2f1d] bg-[#f3c27a]"
  />
);
