import type { CardId, CardSuit } from '@root/engine';
import type { ReactNode } from 'react';
import { reads } from '../CardZoom.tsx';
import { SuitIcon } from '../icons.tsx';

/** The suit of a card, with a small mark at its corner once it has done its work. */
export const TuckedSuit = ({
  suit,
  done,
  className,
  children,
}: {
  suit: CardSuit;
  done: boolean;
  className: string;
  /** Another mark. */
  children?: ReactNode;
}) => (
  <span className="relative block shrink-0">
    <SuitIcon suit={suit} className={`${className} ${done ? 'opacity-50' : ''}`} />
    {done && (
      <svg viewBox="0 0 24 24" className="absolute -right-1 -bottom-1 size-4" aria-hidden="true">
        <circle cx={12} cy={12} r={11} fill="var(--color-ink)" stroke="var(--color-panel)" strokeWidth={2} />
        <path d="M6.5 12.5l4 4 7-8" fill="none" stroke="var(--color-panel)" strokeWidth={3.5} />
      </svg>
    )}
    {children}
  </span>
);

/** The top edge of a card that is tucked behind a board, which is what shows of it. */
export function TuckedCard({
  card,
  picture = card,
  name,
  words,
  suit,
  hasNames,
  isTight,
  isOn = false,
  can = false,
  onClick,
  grab,
}: {
  /** Null for one that isn't from the deck. */
  card: CardId | null;
  /** What it shows whole when somebody points at it, if there is a picture. */
  picture?: string | null;
  name: string;
  /** All there is to say about it. */
  words: string;
  suit: { node: ReactNode; done: boolean };
  hasNames: boolean;
  /** The edges may be too low for two lines. */
  isTight: boolean;
  isOn?: boolean;
  /** Whether it can be chosen now. */
  can?: boolean;
  /** Without it, it is no button. */
  onClick?: (() => void) | undefined;
  /** From `useGrab`. */
  grab?: object;
}) {
  const isLong = hasNames && card !== null && name.length > 7;
  const edge = (
    <>
      {suit.node}
      {hasNames && (
        // A long name goes on two lines.
        <span
          className={
            isLong
              ? `${isTight ? 'truncate' : 'line-clamp-2'} min-w-0 flex-1 text-left text-[0.625rem] leading-[0.6875rem] tracking-tighter`
              : 'truncate'
          }
        >
          {name}
        </span>
      )}
      <span className="sr-only">{words}</span>
    </>
  );
  const color = isOn
    ? 'bg-[#1c1c1c] text-[#fffdf8]'
    : `text-[#23201a] ${suit.done ? 'bg-[#9fb4cf]' : 'bg-[#fffdf8]'}`;
  // Boards that are opened to look at are drawn a little smaller, and there too it has to be 24 pixels high.
  const look = `relative flex ${hasNames ? 'h-full' : 'h-6.5'} w-full items-center rounded-t-md border border-b-0 border-[#23201a] ${isLong ? 'gap-0.75 pl-0.75' : 'gap-1.5 px-1'} text-xs font-semibold ${color}`;
  const zoom = picture ? reads(picture) : {};
  if (!onClick) {
    return (
      <span className={look} title={words} {...zoom}>
        {edge}
      </span>
    );
  }
  return (
    <button
      type="button"
      {...zoom}
      {...grab}
      className={`${look} cursor-pointer ${can ? 'tucked-can' : ''}`}
      onClick={onClick}
    >
      {edge}
    </button>
  );
}
