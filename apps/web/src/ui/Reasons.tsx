import type { Unavailable } from '@root/engine';
import { actionName } from '../lib/choiceText.ts';
import { LawRef } from './LawRef.tsx';

/** What can't be done now, and why. */
export function Reasons({ unavailable, faction }: { unavailable: Unavailable[]; faction: string }) {
  // One reason often covers several actions, such as having none left this turn.
  const byReason = Map.groupBy(unavailable, (u) => `${u.lawRef} ${u.reason}`);
  if (byReason.size === 0) return null;
  return (
    <ul className="grid gap-0.5 text-[0.8125rem] leading-snug text-muted">
      {[...byReason].map(([key, items]) => (
        <li key={key}>
          <strong className="font-semibold">
            {[...new Set(items.map((u) => actionName(u.action, faction)))].join(', ')}:
          </strong>{' '}
          {items[0]?.reason} <LawRef rule={items[0]?.lawRef ?? ''} />
        </li>
      ))}
    </ul>
  );
}
