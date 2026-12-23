import { cardsInText } from '../lib/cardsInText.ts';
import { reads } from './CardZoom.tsx';
import { WithPlaces } from './WithPlaces.tsx';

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
      <WithPlaces key={i} text={part} />
    ),
  );
