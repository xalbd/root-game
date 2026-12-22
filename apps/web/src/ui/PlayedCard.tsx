import { type CardId, getCard } from '@root/engine';
import { cardArt } from '../lib/art.ts';
import { suitName } from '../lib/names.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import { reads } from './CardZoom.tsx';
import { SuitIcon } from './icons.tsx';

interface Props {
  card: CardId;
  onOpen: (card: CardId) => void;
  /** Half as high, where there are many. */
  isLow?: boolean;
}

/** Your crafted cards, with those that can be used now on top: on a small board the rest may be out of sight. */
export function usePlayed(play: CardId[]): { usable: CardId[]; rest: CardId[] } {
  const { decision } = useAsked();
  const isUsable = (card: CardId) => decision?.options.some((o) => o.action === `use:${card}`) ?? false;
  return { usable: play.filter(isUsable), rest: play.filter((card) => !isUsable(card)) };
}

/** A card you crafted, small. While its effect can be used, pressing it does that. Otherwise it opens the card. */
export function PlayedCard({ card, onOpen, isLow }: Props) {
  const { decision, draft } = useAsked();
  // How the engine names the effects of crafted cards: `ownOptions` in rules/abilities.ts.
  const action = `use:${card}`;
  const options = decision?.options.filter((o) => o.action === action) ?? [];
  const canUse = options.length > 0;
  const { suit, name } = getCard(card);
  const isChosen = decision !== null && draft.steps.some((s) => s.action === action);
  const look = isChosen
    ? 'bg-ink text-panel board-piece-can'
    : canUse
      ? 'bg-panel board-piece-can'
      : 'bg-panel';
  return (
    <button
      type="button"
      {...reads(card)}
      aria-pressed={canUse ? isChosen : undefined}
      className={`flex ${isLow ? 'h-4.75' : 'h-7.5'} w-full cursor-pointer items-stretch overflow-hidden rounded-sm border border-edge text-left ${look}`}
      onClick={() => (canUse ? gesture({ type: 'pick', picks: { action }, isBrief: true }) : onOpen(card))}
    >
      <span className="relative w-5 shrink-0">
        <img
          src={cardArt(card)}
          alt=""
          draggable={false}
          className="size-full object-cover object-[50%_30%]"
        />
        <SuitIcon suit={suit} className="absolute bottom-0 left-0 size-3.5" />
      </span>
      <span
        className={`min-w-0 flex-1 self-center pl-0.75 text-[0.65625rem] leading-3 font-semibold tracking-tight ${isLow ? 'truncate' : ''}`}
      >
        {name}
      </span>
      <span className="sr-only">
        {' '}
        ({suitName(suit)}), {canUse ? 'use it' : 'read the card'}
      </span>
    </button>
  );
}
