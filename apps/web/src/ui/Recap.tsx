import type { Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useMemo, useState } from 'react';
import type { Names } from '../lib/names.ts';
import { pointsAt } from '../lib/pointedAt.ts';
import { recapFor, type Told } from '../lib/recap.ts';
import { LaurelIcon } from './board/Laurel.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { SHEET_BUTTON, SideSheet } from './SideSheet.tsx';
import { WithCards } from './WithCards.tsx';

interface Props {
  log: PublicLogEntry[];
  you: Seat | null;
  seats: Seat[];
  names: Names;
  /** Who may win soon. */
  nearWins: Told[];
  /** Shows it on the table, if it can. */
  onWatch: (() => void) | null;
  /** The list of all choices is open, and needs the room unless the window is high. */
  isCramped: boolean;
}

/** What happened while you waited. It comes up when your turn begins, and stays until you close it or the turn ends. */
export function Recap({ log, you, seats, names, nearWins, onWatch, isCramped }: Props) {
  const [closed, setClosed] = useState(0);
  const recap = useMemo(
    () => (you === null ? null : recapFor(log, you, seats, names)),
    [log, you, seats, names],
  );
  if (!recap || recap.turn === closed) return null;
  return (
    <SideSheet
      id="recap-title"
      title={recap.isFirst ? 'Before your first turn' : 'Since your last turn'}
      buttons={
        onWatch && (
          <button type="button" className={SHEET_BUTTON} onClick={onWatch}>
            Watch it
          </button>
        )
      }
      isCramped={isCramped}
      replacesLog="untilActed"
      onClose={() => setClosed(recap.turn)}
    >
      {nearWins.map(({ text, places }) => (
        <p
          key={text}
          {...pointsAt(places)}
          className="rounded-sm bg-near-win px-1.5 py-0.5 font-semibold text-[#1c1c1c]"
        >
          {text}.
        </p>
      ))}
      {recap.toYou.length > 0 && (
        <ul aria-label="What was done to you">
          {recap.toYou.map(({ text, places }) => (
            <li key={text} className="recap-line ml-0!" data-to-you {...pointsAt(places)}>
              <WithCards text={text} />
            </li>
          ))}
        </ul>
      )}
      <ul className="grid gap-2.5 lg:gap-1.5">
        {recap.others.map(({ seat, points, did, wasIdle }) => (
          <li key={seat} data-other="" className="flex gap-2">
            <PlayerMark faction={names.faction(seat)} className="size-6" />
            <div className="min-w-0">
              <p>
                <strong className="font-semibold">{names.seat(seat)}</strong>,{' '}
                {/\d/.test(points) && (
                  <span className="mr-1">
                    <LaurelIcon />
                  </span>
                )}
                {points}
                {wasIdle && <span className="text-muted">, nothing on the map</span>}
              </p>
              <ul>
                {did.map(({ text, places }) => (
                  <li key={text} className="recap-line" {...pointsAt(places)}>
                    <WithCards text={text} />
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
    </SideSheet>
  );
}
