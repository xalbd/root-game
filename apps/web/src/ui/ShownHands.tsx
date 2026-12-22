import type { Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useMemo, useState } from 'react';
import { toggleDetail } from '../lib/details.ts';
import type { Names } from '../lib/names.ts';
import { loadSeen, saveSeen, shownHands } from '../lib/shown.ts';
import { CardChip } from './CardChip.tsx';
import { PlayerMark } from './PlayerMark.tsx';

interface Props {
  code: string;
  log: PublicLogEntry[];
  you: Seat | null;
  names: Names;
}

/** Cards that somebody had to show to you alone. They stay until you close them or have had a turn since, so that you can't miss them. */
export function ShownHands({ code, log, you, names }: Props) {
  const [seen, setSeen] = useState(() => loadSeen(code));
  const shown = useMemo(() => shownHands(log, you, seen), [log, you, seen]);
  const close = () => {
    const version = Math.max(...shown.map((s) => s.version));
    saveSeen(code, version);
    setSeen(version);
  };
  // With Codebreakers it can be everybody's hand, and the map needs its room.
  const isShort = shown.length > 1;
  const panel = shown.length > 0 && (
    <section
      aria-label="Shown to you"
      className="shown-hands flex items-start gap-3 rounded-lg border-2 border-ink bg-parchment py-1.5 pr-1.5 pl-3 [grid-area:shown]"
    >
      <ul className="flex min-w-0 flex-1 flex-wrap gap-x-5 gap-y-1.5">
        {shown.map(({ seat, cards }) => (
          <li key={seat} className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <PlayerMark faction={names.faction(seat)} className="size-7" />
            {isShort ? (
              <p className="text-sm font-semibold" title="Only you see these cards">
                {names.seat(seat)}'s hand:
              </p>
            ) : (
              <p className="text-sm max-lg:basis-[calc(100%-2.5rem)]">
                <strong className="font-semibold">{names.seat(seat)} showed you their hand.</strong> Nobody
                else saw {cards.length === 1 ? 'this card' : 'these cards'}:
              </p>
            )}
            {cards.length === 0 && <p className="text-sm">no cards</p>}
            {cards.map((card) => (
              <CardChip key={card} card={card} onOpen={(id) => toggleDetail({ type: 'card', card: id })} />
            ))}
          </li>
        ))}
      </ul>
      <button type="button" className="btn shrink-0" onClick={close}>
        Close
      </button>
    </section>
  );
  // Always there, because screen readers only announce changes to what they know.
  return (
    <div aria-live="polite" className="contents">
      {panel}
    </div>
  );
}
