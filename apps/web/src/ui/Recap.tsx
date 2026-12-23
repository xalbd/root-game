import type { Seat } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { useMemo, useState } from 'react';
import type { Names } from '../lib/names.ts';
import { pointsAt } from '../lib/pointedAt.ts';
import { recapFor, type Told } from '../lib/recap.ts';
import { PlayerMark } from './PlayerMark.tsx';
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

/** On a desktop they leave the room to the text below. */
const BUTTON =
  'btn lg:min-h-0 lg:border-0 lg:bg-transparent lg:p-0 lg:text-xs lg:font-normal lg:underline lg:underline-offset-2';

/** What happened while you waited. It comes up when your turn begins, and stays until you close it or the turn ends. */
export function Recap({ log, you, seats, names, nearWins, onWatch, isCramped }: Props) {
  const [closed, setClosed] = useState(0);
  const recap = useMemo(
    () => (you === null ? null : recapFor(log, you, seats, names)),
    [log, you, seats, names],
  );
  if (!recap || recap.turn === closed) return null;
  return (
    <section
      aria-labelledby="recap-title"
      data-recap=""
      className={`panel flex min-h-0 flex-col border-2 border-ink max-lg:shrink-0 lg:min-h-28 lg:[@media(min-height:50rem)]:min-h-32 ${isCramped ? 'lg:[@media(max-height:70rem)]:hidden' : ''}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-line py-1 pr-1 pl-3 lg:h-7.5 lg:py-0 lg:pr-3">
        <h2 id="recap-title" className="text-sm font-semibold lg:font-heading lg:text-base">
          {recap.isFirst ? 'Before your first turn' : 'Since your last turn'}
        </h2>
        <div className="flex gap-1 lg:gap-3">
          {onWatch && (
            <button type="button" className={BUTTON} onClick={onWatch}>
              Watch it
            </button>
          )}
          <button type="button" className={BUTTON} onClick={() => setClosed(recap.turn)}>
            Close
          </button>
        </div>
      </header>
      <div
        // biome-ignore lint/a11y/noNoninteractiveTabindex: to scroll it with the keyboard
        tabIndex={0}
        className="fades relative grid min-h-0 content-start gap-2.5 overflow-y-auto p-3 text-sm lg:gap-1.5 lg:px-2.5 lg:py-1.5"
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
        {recap.losses && (
          <p className="recap-line font-semibold" {...pointsAt(recap.losses.places)}>
            {recap.losses.text}
          </p>
        )}
        <ul className="grid gap-2.5 lg:gap-1.5">
          {recap.others.map(({ seat, points, did }) => (
            <li key={seat} className="flex gap-2">
              <PlayerMark faction={names.faction(seat)} className="size-6" />
              <div className="min-w-0">
                <p>
                  <strong className="font-semibold">{names.seat(seat)}</strong>, {points}
                  {did.length === 0 && <span className="text-muted">, nothing on the map</span>}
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
      </div>
    </section>
  );
}
