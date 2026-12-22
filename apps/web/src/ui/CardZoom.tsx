import type { CardId, PlayerView } from '@root/engine';
import { type CSSProperties, useEffect, useState } from 'react';
import { cardArt } from '../lib/art.ts';
import { besideCard } from './besideCard.ts';

/** For whatever shows a card or quest small: pointing at it, or going to it with the keyboard, shows it whole. */
export const reads = (card: CardId) => ({ 'data-reads': card });

/** As long as for the cards in hand, so that nothing flickers under a passing mouse. */
const DELAY = 250;

interface Shown {
  card: CardId;
  from: Element;
  style: CSSProperties;
}

/** The card that is being pointed at, for everything marked with `reads`. Clicking still opens it to stay. */
export function CardZoom({ view }: { view: PlayerView }) {
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    let current: Element | null = null;
    const hide = () => {
      window.clearTimeout(timer);
      current = null;
      setShown(null);
    };
    const look = (target: EventTarget | null) => {
      const from = target instanceof Element ? target.closest<HTMLElement>('[data-reads]') : null;
      if (from === current) return;
      hide();
      const card = from?.dataset.reads;
      if (!from || !card) return;
      current = from;
      timer = window.setTimeout(() => {
        // What you hold would be under it.
        if (!from.isConnected || document.querySelector('[data-held]')) return;
        const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
        const screen = { width: window.innerWidth, height: window.innerHeight };
        setShown({ card, from, style: besideCard(from.getBoundingClientRect(), screen, rem) });
      }, DELAY);
    };
    const onPointer = (e: PointerEvent) => e.pointerType === 'mouse' && look(e.target);
    const onFocus = (e: FocusEvent) =>
      e.target instanceof Element && e.target.matches(':focus-visible') ? look(e.target) : hide();
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && hide();
    document.addEventListener('pointerover', onPointer);
    document.addEventListener('pointerdown', hide);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('keydown', onKey);
    document.addEventListener('scroll', hide, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerover', onPointer);
      document.removeEventListener('pointerdown', hide);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('scroll', hide, true);
    };
  }, []);

  // The card may have left the table while it was being read.
  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever anything on the table changes
  useEffect(() => {
    setShown((s) => (s && !s.from.isConnected ? null : s));
  }, [view]);

  if (!shown) return null;
  return (
    <img
      key={shown.card}
      src={cardArt(shown.card)}
      alt=""
      data-card-zoom=""
      className="pointer-events-none fixed z-50 rounded-xl shadow-[0_6px_18px_#000a]"
      style={shown.style}
      onError={() => setShown(null)}
    />
  );
}
