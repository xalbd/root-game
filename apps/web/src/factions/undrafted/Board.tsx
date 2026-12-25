import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { useAction } from '../../ui/board/useAsked.ts';
import { DraftPool } from '../../ui/DraftPool.tsx';
import type { PanelProps } from '../types.ts';

/** There is no board to show yet, so the cards to choose from lie in its place. */
export function UndraftedBoard({ draft = [] }: PanelProps) {
  const { options } = useAction('draft');
  return (
    <BoardPart aria-label="Factions to choose from" className="min-h-0 flex-1">
      <DraftPool cards={draft} options={options} />
    </BoardPart>
  );
}
