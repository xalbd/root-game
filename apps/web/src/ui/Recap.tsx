import type { Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useMemo, useState } from 'react';
import type { Names } from '../lib/names.ts';
import { pointsText, recapFor } from '../lib/recap.ts';
import { PlayerMark } from './PlayerMark.tsx';
import { WithCards } from './WithCards.tsx';

interface Props {
  log: PublicLogEntry[];
  you: Seat | null;
  seats: Seat[];
  names: Names;
  /** Shows it on the table, if it can. */
  onWatch: (() => void) | null;
  /** Whether the map shows where. */
  isMarked: boolean;
}

/** What happened while you waited. It comes up when your turn begins, and stays until you close it or the turn ends. */
export function Recap({ log, you, seats, names, onWatch, isMarked }: Props) {
  const [closed, setClosed] = useState(0);
  const recap = useMemo(
    () => (you === null ? null : recapFor(log, you, seats, names)),
    [log, you, seats, names],
  );
  if (!recap || recap.turn === closed) return null;
  return (
    <section
      aria-labelledby="recap-title"
      className="panel flex min-h-0 flex-col border-2 border-ink max-lg:shrink-0 lg:max-h-[55%] lg:min-h-28"
    >
      <header className="flex items-center justify-between gap-2 border-b border-line py-1 pr-1 pl-3">
        <h2 id="recap-title" className="text-sm font-semibold lg:font-heading lg:text-base">
          {recap.isFirst ? 'Before your first turn' : 'Since your last turn'}
        </h2>
        <div className="flex gap-1">
          {onWatch && (
            <button type="button" className="btn" onClick={onWatch}>
              Watch it
            </button>
          )}
          <button type="button" className="btn" onClick={() => setClosed(recap.turn)}>
            Close
          </button>
        </div>
      </header>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: to scroll it with the keyboard */}
      <div tabIndex={0} className="relative grid min-h-0 content-start gap-2.5 overflow-y-auto p-3 text-sm">
        {isMarked && <p className="text-xs text-muted">Black tags on the map show what changed.</p>}
        {recap.losses && <p className="font-semibold">{recap.losses}</p>}
        <ul className="grid gap-2.5">
          {recap.others.map(({ seat, points, did }) => (
            <li key={seat} className="flex gap-2">
              <PlayerMark faction={names.faction(seat)} className="size-6" />
              <div className="min-w-0">
                <p>
                  <strong className="font-semibold">{names.seat(seat)}</strong>, {pointsText(points)}
                </p>
                <ul>
                  {did.length === 0 && <li className="text-muted">Nothing on the map</li>}
                  {did.map((deed) => (
                    <li key={deed}>
                      <WithCards text={deed} />
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
