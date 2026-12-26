import type { ReactNode } from 'react';
import { Laurel } from '../../ui/board/Laurel.tsx';

/** On the right of its row. */
export const Points = ({ children, title }: { children: ReactNode; title: string }) => (
  <span title={title} className="ml-auto [--grow:0.85]">
    <Laurel>{children}</Laurel>
  </span>
);
