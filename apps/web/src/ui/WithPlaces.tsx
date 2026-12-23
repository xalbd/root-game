import type { Suit } from '@root/engine';
import { suitPath } from './icons.tsx';

/** "Fox 6", also with where that is: "Fox 6 (left)". */
const PLACE = /((?:Fox|Rabbit|Mouse) \d+(?: \([^)]*\))?)/;
export const namesPlace = (text: string) => PLACE.test(text);
const PARTS = /^(\w+) (\d+)/;

/**
 * Text that names clearings, with each as it is on the map: the icon of its suit and its number. The words are still
 * there for whoever listens instead.
 */
export const WithPlaces = ({ text }: { text: string }) => (
  <>
    {text.split(PLACE).map((part, i) => {
      const [, suit, number] = (i % 2 && part.match(PARTS)) || [];
      if (!suit || !number) return part;
      // biome-ignore lint/suspicious/noArrayIndexKey: the sentence never changes
      return <Mark key={i} number={number} words={part} suit={suit.toLowerCase() as Suit} />;
    })}
  </>
);

const Mark = ({ suit, number, words }: { suit: Suit; number: string; words: string }) => (
  <span
    className="place-mark"
    style={{ background: `var(--color-suit-${suit})`, color: `var(--color-on-${suit})` }}
    // Shown by the style sheet, so that it is neither read out nor found twice.
    data-number={number}
  >
    <svg viewBox="0 0 24 24" className="size-[0.9em]" aria-hidden="true">
      <path d={suitPath(suit)} fill="currentColor" />
    </svg>
    <span className="sr-only">{words}</span>
  </span>
);
