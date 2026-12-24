import { LOYALIST_LIMIT } from '@root/engine';
import { WoodenIcon } from '../../ui/Wooden.tsx';

/** They hang upside down, like the bats printed on the board. Faint ones are free places. */
export const Loyalists = ({ n, className }: { n: number; className: string }) => (
  <span className="flex gap-0.5">
    <span className="sr-only">
      {n} of {LOYALIST_LIMIT}
    </span>
    {Array.from({ length: LOYALIST_LIMIT }, (_, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: they are all alike
      <span key={i} className={`rotate-180 ${i < n ? '' : 'opacity-20 grayscale'}`}>
        <WoodenIcon faction="council" className={className} />
      </span>
    ))}
  </span>
);
