import type { CultSummary, SeatView } from '@root/engine';
import { suitName } from '../../lib/names.ts';
import { SuitIcon } from '../../ui/icons.tsx';

/** What the Lost Souls make of the Outcast if nothing more is discarded. Everybody can influence that. */
export function NextOutcast({ seat }: { seat: SeatView }) {
  const { next } = seat.summary as CultSummary;
  if (!next.outcast) return null;
  const what = `${suitName(next.outcast)}${next.hated ? ', Hated' : ''}`;
  return (
    <div
      title={`With the Lost Souls as they are now, the next Outcast is ${what}`}
      className="flex items-center gap-1 text-xs whitespace-nowrap"
    >
      <dt className="text-muted">Next</dt>
      <dd className="inline-flex items-center gap-1">
        <SuitIcon suit={next.outcast} className="size-4.5" />
        <span className="sr-only">{suitName(next.outcast)}</span>
        {next.hated && 'Hated'}
      </dd>
    </div>
  );
}
