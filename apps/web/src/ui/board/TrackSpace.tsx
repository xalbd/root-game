import type { SeatView } from '@root/engine';
import type { ReactNode } from 'react';
import { PieceIcon } from '../PieceIcon.tsx';
import { BoardPiece } from './BoardPiece.tsx';
import { Laurel } from './Laurel.tsx';

interface Props {
  seat: SeatView;
  piece: { kind: 'building' | 'token'; name: string };
  /** What the next piece is and does, such as "Workshop: costs 2 wood, scores 2 points". */
  label: string;
  points: number;
  /** What it brings instead of points. */
  gives?: ReactNode;
  state: 'used' | 'next' | 'later';
  /** Once it is uncovered, its player draws one card more. */
  extraCard?: boolean;
  /** Its points are the ones that count now. */
  isCurrent?: boolean;
}

/** Boards with more room set `--grow`. */
const PIECE = 'size-[calc(2.25rem*var(--grow,1))]';

/** One space of a track. Its piece leaves for the map, and uncovers what is printed below: its points on a faint picture of it. */
export function TrackSpace({
  seat,
  piece,
  label,
  points,
  gives,
  state,
  extraCard = false,
  isCurrent = false,
}: Props) {
  return (
    <span
      className="board-slot relative mx-auto grid size-[calc(2.625rem*var(--grow,1))] place-content-center"
      title={label}
    >
      {state === 'used' && (
        <>
          <PieceIcon
            faction={seat.faction}
            {...piece}
            className={`absolute inset-0 m-auto ${PIECE} opacity-25`}
          />
          {gives !== undefined ? (
            <span className="relative text-sm font-bold whitespace-nowrap">
              <span className="sr-only">On the map, </span>
              {gives}
            </span>
          ) : points > 0 || isCurrent ? (
            <Laurel isCurrent={isCurrent}>
              <span className="sr-only">On the map, </span>+{points}
            </Laurel>
          ) : (
            <span className="sr-only">On the map, +0</span>
          )}
        </>
      )}
      {state === 'next' && (
        <BoardPiece seat={seat.seat} faction={seat.faction} piece={piece} label={label} className={PIECE} />
      )}
      {state === 'later' && <PieceIcon faction={seat.faction} {...piece} className={PIECE} />}
      {state !== 'used' && gives !== null && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-1.5 -bottom-1 z-1 rounded-full border border-[#8c6a2e] bg-[#fffdf8] px-1 text-xs leading-3.75 font-bold text-[#23201a]"
        >
          {gives ?? `+${points}`}
        </span>
      )}
      {extraCard && <ExtraCardMark />}
    </span>
  );
}

export const spaceState = (index: number, used: number) =>
  index < used ? 'used' : index === used ? 'next' : 'later';

/** Printed where a piece that leaves lets its player draw one card more: a card of all four suits with a plus. */
export const ExtraCardMark = () => (
  <svg
    viewBox="0 0 12 16"
    aria-hidden="true"
    className="pointer-events-none absolute -top-1.5 -right-1.5 h-4.5 w-3.5"
  >
    <path d="M1 1H6V8H1z" fill="#e08a4f" />
    <path d="M6 1H11V8H6z" fill="#7fb9bb" />
    <path d="M1 8H6V15H1z" fill="#c9402d" />
    <path d="M6 8H11V15H6z" fill="#ecc83c" />
    <rect
      x={0.8}
      y={0.8}
      width={10.4}
      height={14.4}
      rx={1.5}
      fill="none"
      stroke="#23201a"
      strokeWidth={1.4}
    />
    <path d="M6 4.6V11.4M2.9 8H9.1" stroke="#23201a" strokeWidth={3.4} />
    <path d="M6 5V11M3.3 8H8.7" stroke="#fff" strokeWidth={1.7} />
  </svg>
);
