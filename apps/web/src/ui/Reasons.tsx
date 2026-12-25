import type { Unavailable } from '@root/engine';
import { actionName } from '../lib/choiceText.ts';
import { LawRef } from './LawRef.tsx';
import { WithPlaces } from './WithPlaces.tsx';

const nameOf = ({ action, note }: Unavailable, faction: string) =>
  actionName(action, faction) + (note ? ` (${note})` : '');

/** What can't be done now, and why. Folded where something else needs the room: on a phone the map, and at a full table what many others did. */
export function Reasons({ unavailable, faction }: { unavailable: Unavailable[]; faction: string }) {
  // One reason often covers several actions, such as having none left this turn.
  const byReason = Map.groupBy(unavailable, (u) => `${u.lawRef} ${u.reason}`);
  if (byReason.size === 0) return null;
  const reasons = (
    <ul className="grid gap-x-4 gap-y-0.5 text-[0.8125rem] leading-snug text-muted">
      {[...byReason].map(([key, items]) => (
        <li key={key}>
          <strong className="font-semibold">
            {[...new Set(items.map((u) => nameOf(u, faction)))].join(', ')}:
          </strong>{' '}
          <WithPlaces text={items[0]?.reason ?? ''} /> <LawRef rule={items[0]?.lawRef ?? ''} />
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <div data-reasons="open" className="max-lg:hidden">
        {reasons}
      </div>
      <details data-reasons="folded" className="text-sm lg:hidden">
        <summary className="max-lg:min-h-9 cursor-pointer content-center text-muted">
          What you can't do now, and why
        </summary>
        {reasons}
      </details>
    </>
  );
}
