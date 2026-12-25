import { findCard } from '@root/engine';
import { cardArt, cardBackArt } from '../../lib/art.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { reads } from '../../ui/CardZoom.tsx';
import type { PanelProps } from '../types.ts';
import { orderOf } from './order.ts';

/** This turn's, until it has gone where it goes. */
export function OrderCard({ seat, phase, onCard }: PanelProps) {
  const card = orderOf(seat);
  return (
    <BoardPart
      aria-label="Order card"
      className="board-box flex min-h-0 flex-col items-center gap-1 px-1.5 pb-1.5"
    >
      <Heading part="order" className="text-sm leading-5">
        Order card
      </Heading>
      {card ? (
        <button type="button" className="cursor-pointer" {...reads(card)} onClick={() => onCard(card)}>
          <img src={cardArt(card)} alt={findCard(card)?.name ?? card} className="w-full rounded-md shadow" />
        </button>
      ) : (
        <>
          <img src={cardBackArt} alt="" className="w-full rounded-md opacity-45 grayscale" />
          <p className="text-center text-[0.6875rem] leading-3.25">
            {phase && phase !== 'birdsong' ? 'Already used this turn' : 'Revealed when its turn begins'}
          </p>
        </>
      )}
    </BoardPart>
  );
}
