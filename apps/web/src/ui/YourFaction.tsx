import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { LawRef } from './LawRef.tsx';
import { SideSheet } from './SideSheet.tsx';

/** How a faction scores and plays, to read until its first turn: there is nothing to sum up yet. */
export function YourFaction({
  id,
  isCramped,
  onClose,
}: {
  id: FactionId;
  isCramped: boolean;
  onClose: () => void;
}) {
  const { name, basics } = factionUi(id);
  if (!basics) return null;
  return (
    <SideSheet
      id="your-faction"
      title={name}
      isCramped={isCramped}
      replacesLog="untilClosed"
      closeLabel="Show the log"
      onClose={onClose}
    >
      <dl className="grid gap-2">
        {basics.map(({ title, text, law }) => (
          <div key={title}>
            <dt className="flex items-center justify-between font-semibold">
              {title} <LawRef rule={law} />
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </SideSheet>
  );
}
