import type { Unavailable } from '@root/engine';
import type { Explained } from '../../factions/types.ts';
import { lawName } from '../../lib/law.ts';

/**
 * Beside whatever is in a `group/tip`. Why something can't be done comes at once. What it is or does waits a moment, so as
 * not to be in the way of who knows.
 */
export function Tip({
  id,
  reason,
  note,
  explained,
}: {
  id: string;
  reason?: Unavailable;
  note?: string;
  explained?: Explained;
}) {
  return (
    <span id={id} role="tooltip" className={`board-tip ${reason || note ? '' : 'board-tip-late'}`}>
      {note && <span className="block">{note}</span>}
      {reason && <TipLine text={reason.reason} law={reason.lawRef} />}
      {explained && (
        <span className={reason || note ? 'font-normal text-muted' : ''}>
          <TipLine {...explained} />
        </span>
      )}
    </span>
  );
}

const TipLine = ({ text, law }: Explained) => {
  const cited = lawName(law);
  return (
    <span className="block">
      {text} {cited && <span className="whitespace-nowrap opacity-80">({cited})</span>}
    </span>
  );
};
