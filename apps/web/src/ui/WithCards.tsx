import { Fragment } from 'react';
import { cardsInText } from '../lib/cardsInText.ts';
import { reads } from './CardZoom.tsx';

/** A clearing's suit and number stay on one line. */
const together = (text: string) =>
  text.split(/(\p{Lu}\p{L}+ \d+)/u).map((part, i) =>
    i % 2 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: the sentence never changes
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );

/** A sentence about the game. Pointing at a card in it shows the card. */
export const WithCards = ({ text }: { text: string }) =>
  cardsInText(text).map(({ text: part, card }, i) =>
    card ? (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: the sentence never changes
        key={i}
        {...reads(card)}
        className="underline decoration-muted decoration-dotted underline-offset-3"
      >
        {part}
      </span>
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: the sentence never changes
      <Fragment key={i}>{together(part)}</Fragment>
    ),
  );
