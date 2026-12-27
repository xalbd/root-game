import { type CardId, getCard } from '@root/engine';
import { cardArt } from '../lib/art.ts';
import { count, suitName } from '../lib/names.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import { reads } from './CardZoom.tsx';
import { SuitIcon, WarriorIcon } from './icons.tsx';

interface Props {
  card: CardId;
  onOpen: (card: CardId) => void;
  /** Half as high, where there are many. */
  isLow?: boolean;
  /** Warriors that lie on it. */
  holds?: number;
}

/** Your crafted cards, with those that can be used now on top: on a small board the rest may be out of sight. */
export function usePlayed(play: CardId[]): { usable: CardId[]; rest: CardId[] } {
  const { decision } = useAsked();
  const isUsable = (card: CardId) => decision?.options.some((o) => o.action === `use:${card}`) ?? false;
  return { usable: play.filter(isUsable), rest: play.filter((card) => !isUsable(card)) };
}

/** Warriors that lie on a card. The card's owner sees whose they are in their details. */
export const OnCard = ({ n }: { n: number }) => (
  <span
    title={`${count(n, 'warrior')} on this card`}
    className="flex shrink-0 items-center gap-0.5 self-center rounded-full bg-ink px-1.25 text-xs/4 font-bold text-panel tabular-nums"
  >
    <WarriorIcon className="h-2.75" />
    {n}
    <span className="sr-only"> {n === 1 ? 'warrior' : 'warriors'} on it</span>
  </span>
);

/** "Codebreakers" would be cut off on the narrowest boards. */
const hasLongWord = (name: string) => name.split(' ').some((word) => word.length > 11);

/** A card you crafted, small. While its effect can be used, pressing it does that. Otherwise it opens the card. */
export function PlayedCard({ card, onOpen, isLow, holds = 0 }: Props) {
  const { decision, draft } = useAsked();
  // How the engine names the effects of crafted cards: `ownOptions` in rules/abilities.ts.
  const action = `use:${card}`;
  const options = decision?.options.filter((o) => o.action === action) ?? [];
  const canUse = options.length > 0;
  const { suit, name } = getCard(card);
  const isTight = !isLow && hasLongWord(name);
  const isChosen = decision !== null && draft.steps.some((s) => s.action === action);
  const look = isChosen
    ? 'bg-ink text-panel board-piece-on'
    : canUse
      ? 'bg-panel board-piece-can'
      : 'bg-panel';
  return (
    <button
      type="button"
      {...reads(card)}
      aria-pressed={canUse ? isChosen : undefined}
      className={`flex ${isLow ? 'min-h-4.75' : 'h-7.5'} w-full cursor-pointer items-stretch overflow-hidden rounded-sm border border-edge text-left ${look}`}
      onClick={() => (canUse ? gesture({ type: 'pick', picks: { action }, isBrief: true }) : onOpen(card))}
    >
      <span className={`relative shrink-0 ${isTight ? 'w-3.5' : 'w-5'}`}>
        <img
          src={cardArt(card)}
          alt=""
          draggable={false}
          className="absolute inset-0 size-full object-cover object-[50%_30%]"
        />
        <SuitIcon suit={suit} className="absolute bottom-0 left-0 size-3.5" />
      </span>
      <span
        className={`min-w-0 flex-1 self-center leading-3 font-semibold tracking-tight ${isTight ? 'pl-0.5 text-[0.59375rem] tracking-tighter' : `pl-0.75 text-[0.65625rem] ${isLow ? 'truncate' : ''}`}`}
      >
        {name}
      </span>
      {holds > 0 && <OnCard n={holds} />}
      <span className="sr-only">
        {' '}
        ({suitName(suit)}), {canUse ? 'use it' : 'read the card'}
      </span>
    </button>
  );
}
