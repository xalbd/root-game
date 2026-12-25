import type { Option } from '@root/engine';
import type { ReactNode } from 'react';
import { gesture } from '../../lib/store.ts';
import { reads } from '../CardZoom.tsx';

interface Props {
  option: Option;
  art: string;
  /** Pointing at it shows this card whole. */
  card?: string;
  name: string;
  /** What it brings right away. */
  gives: ReactNode;
  /** Its power. The print on the card is too small to read here. */
  text: ReactNode;
}
/** A leader or character that lies there to be chosen. */
export function PickCard({ option, art, card, name, gives, text }: Props) {
  return (
    <button
      type="button"
      {...(card && reads(card))}
      className="board-piece board-piece-can @container min-w-0 max-w-96 flex-1 bg-[#fffdf8] p-1 text-[#23201a]"
      onClick={() => gesture({ type: 'pick', picks: { id: option.id } })}
    >
      <span className="flex h-full flex-col gap-1 @min-[15rem]:flex-row @min-[15rem]:items-center">
        <img
          src={art}
          alt=""
          className="h-0 w-full flex-1 object-contain @min-[15rem]:h-full @min-[15rem]:w-auto @min-[15rem]:flex-none"
        />
        <span className="text-center text-xs/snug text-balance">
          <strong className="block font-heading text-sm font-normal">{name}</strong>{' '}
          <strong className="block font-semibold">{gives}</strong> {text}
        </span>
      </span>
    </button>
  );
}
