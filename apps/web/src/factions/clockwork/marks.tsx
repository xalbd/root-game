import type { ReactNode } from 'react';
import { Laurel } from '../../ui/board/Laurel.tsx';

/** How much of a track is on the map. */
export function Pips({ of, filled }: { of: number; filled: number }) {
  return (
    <span aria-hidden="true" className="flex gap-0.5">
      {Array.from({ length: of }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: places on a track
          key={i}
          className={`size-2 rounded-xs border border-[#23201a] ${i < filled ? 'bg-[#23201a]' : ''}`}
        />
      ))}
    </span>
  );
}
/** On the right of its row. */
export const Points = ({ children, title }: { children: ReactNode; title: string }) => (
  <span title={title} className="ml-auto [--grow:0.85]">
    <Laurel>{children}</Laurel>
  </span>
);
