import type { Option } from '@root/engine';
import { gesture } from '../../lib/store.ts';

/** A leader or character that lies there to be chosen. */
export function PickCard({ option, art, text }: { option: Option; art: string; text: string }) {
  return (
    <button
      type="button"
      title={text}
      className="board-piece board-piece-can h-44 max-h-full"
      onClick={() => gesture({ type: 'pick', picks: { id: option.id } })}
    >
      <img src={art} alt={option.label} className="h-full rounded-md" />
    </button>
  );
}
