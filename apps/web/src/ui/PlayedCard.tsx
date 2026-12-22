import { type CardId, getCard } from '@root/engine';
import { suitName } from '../lib/names.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import { CardChip } from './CardChip.tsx';
import { SuitIcon } from './icons.tsx';

interface Props {
  card: CardId;
  onOpen: (card: CardId) => void;
}

/** Your crafted cards, with those that can be used now on top: on a small board the rest may be out of sight. */
export function usePlayed(play: CardId[]): { usable: CardId[]; rest: CardId[] } {
  const { decision } = useAsked();
  const isUsable = (card: CardId) => decision?.options.some((o) => o.action === `use:${card}`) ?? false;
  return { usable: play.filter(isUsable), rest: play.filter((card) => !isUsable(card)) };
}

/** A card you crafted. While its effect can be used, pressing it does that. Otherwise it opens the card. */
export function PlayedCard({ card, onOpen }: Props) {
  const { decision, draft } = useAsked();
  // How the engine names the effects of crafted cards: `ownOptions` in rules/abilities.ts.
  const action = `use:${card}`;
  const options = decision?.options.filter((o) => o.action === action) ?? [];
  if (options.length === 0) return <CardChip card={card} onOpen={onOpen} />;
  const { suit, name } = getCard(card);
  const isChosen = decision !== null && draft.steps.some((s) => s.action === action);
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      title={options.length === 1 ? options[0]?.label : `Use ${name}`}
      className={`board-action board-action-can ${isChosen ? 'board-action-on' : 'board-piece-can'} max-w-full gap-1 rounded-full! py-0.5 pr-2 pl-0.5`}
      onClick={() => gesture({ type: 'pick', picks: { action }, isBrief: true })}
    >
      <SuitIcon suit={suit} className="size-4.5" />
      <span className="truncate">{name}</span>
      <span className="sr-only"> ({suitName(suit)}), use it</span>
    </button>
  );
}
