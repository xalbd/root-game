import type { CardId, PlayerView } from '@root/engine';
import { useState } from 'react';
import { cardArt, isWide } from '../lib/art.ts';
import { besideCard } from './besideCard.ts';
import { usePointedAt } from './usePointedAt.ts';

/** For whatever shows a card or quest small: pointing at it, or going to it with the keyboard, shows it whole. */
export const reads = (card: CardId) => ({ 'data-reads': card });

/** The card that is being pointed at, for everything marked with `reads`. Clicking still opens it to stay. It is given the
 * view because the card may leave the table while it is being read. */
export function CardZoom(_: { view: PlayerView }) {
  const from = usePointedAt('[data-reads]');
  const card = from?.getAttribute('data-reads');
  return from?.isConnected && card ? <Zoomed key={card} {...{ card, from }} /> : null;
}

function Zoomed({ card, from }: { card: CardId; from: Element }) {
  const [isMissing, setMissing] = useState(false);
  const [style] = useState(() => {
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    const screen = { width: window.innerWidth, height: window.innerHeight };
    return besideCard(from.getBoundingClientRect(), screen, rem, isWide(card));
  });
  if (isMissing) return null;
  return (
    <img
      src={cardArt(card)}
      alt=""
      data-card-zoom=""
      // Some of the Vagabond's characters are drawn for the slate of their board, and see-through.
      className="pointer-events-none fixed z-50 rounded-xl bg-[#47505f] shadow-[0_6px_18px_#000a]"
      style={style}
      onError={() => setMissing(true)}
    />
  );
}
