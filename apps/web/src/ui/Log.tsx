import type { PlayerView, Seat } from '@root/engine';
import { useEffect, useRef, useState } from 'react';
import { foldRepeats, type LogGroup, markOf, sinceLastTurn } from '../lib/log.ts';
import { PlayerMark } from './PlayerMark.tsx';
import { WithCards } from './WithCards.tsx';

/** A list goes on moving for a moment after the hand is off. */
const BY_HAND_MS = 1000;

interface Props {
  groups: LogGroup[];
  seats: PlayerView['seats'];
  hirelings: PlayerView['hirelings'];
  you: Seat | null;
  /** On a phone, whether it is on screen. */
  shown: boolean;
  /** Out of the way for now. New lines are still announced. */
  hidden: boolean;
  /** Shows the table as it was at this version. */
  onLookBack: (version: number) => void;
  /** The same for one step before now. */
  onLatest: (() => void) | null;
}

export function Log({ groups, seats, hirelings, you, shown: isShown, hidden, onLookBack, onLatest }: Props) {
  const [recent, setRecent] = useState(false);
  const since = sinceLastTurn(groups, you);
  const shown = recent && since !== null ? groups.filter((g) => g.key >= since) : groups;
  const list = useRef<HTMLOListElement>(null);
  const lines = groups.reduce((n, g) => n + g.lines.length, 0);
  const latest = groups.at(-1)?.lines.at(-1);

  // Still the newest line when a longer question takes some of the room, unless they are reading further up.
  const isAtEnd = useRef(true);
  /** When they last did something that scrolls. The list also moves by itself, when it changes or comes back into sight. */
  const lastTouched = useRef(Number.NEGATIVE_INFINITY);
  const onTouched = () => {
    lastTouched.current = performance.now();
  };
  // What happened since your last turn is read from its beginning, and everything else from the end.
  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever it comes into sight
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    isAtEnd.current = !recent;
    el.scrollTo({ top: recent ? 0 : el.scrollHeight });
  }, [recent, isShown, hidden]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever there is a new line
  useEffect(() => {
    // While looking back, the newest line is what the table shows.
    if (isAtEnd.current || !onLatest) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [lines]);
  useEffect(() => {
    const el = list.current;
    if (!el || typeof ResizeObserver === 'undefined') return; // jsdom
    const observer = new ResizeObserver(() => {
      if (isAtEnd.current) el.scrollTo({ top: el.scrollHeight });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      {/* Only the newest line is announced. Reading out every change to a long list would never end. */}
      <p aria-live="polite" className="sr-only">
        {latest?.text}
      </p>
      <section
        aria-labelledby="log-title"
        data-log=""
        className={`note min-h-0 flex-1 flex-col max-lg:min-h-48 lg:@container-size lg:min-h-10.5 lg:overflow-hidden ${hidden ? 'hidden' : 'flex'}`}
      >
        <div className="flex min-h-10 items-center justify-between gap-2 border-b border-line px-3 py-0.5">
          <h2 id="log-title" className="text-sm font-semibold lg:font-heading lg:text-base">
            Log
          </h2>
          {since !== null && (
            <button
              type="button"
              className="cursor-pointer text-xs underline underline-offset-2 max-lg:min-h-9"
              aria-pressed={recent}
              data-since=""
              onClick={() => setRecent(!recent)}
            >
              {recent ? 'Show the whole game' : 'Show since your last turn'}
            </button>
          )}
          {onLatest && (
            <button
              type="button"
              className="cursor-pointer text-xs underline underline-offset-2 max-lg:min-h-9"
              onClick={onLatest}
            >
              Look back
            </button>
          )}
        </div>
        <ol
          ref={list}
          onScroll={({ currentTarget: el }) => {
            // All of it is in sight, which says nothing about where they want to read.
            if (el.scrollHeight <= el.clientHeight) return;
            const byHand = performance.now() - lastTouched.current < BY_HAND_MS;
            // As long as it keeps moving, such as while they hold the scroll bar.
            if (byHand) onTouched();
            if (el.scrollHeight - el.clientHeight - el.scrollTop <= 1) isAtEnd.current = true;
            else if (byHand) isAtEnd.current = false;
          }}
          onWheel={onTouched}
          onTouchMove={onTouched}
          onPointerDown={onTouched}
          onKeyDown={onTouched}
          className="fades relative grid min-h-0 flex-1 content-start gap-2 overflow-y-auto p-3 text-sm lg:[@container(height<6rem)]:py-1.5 lg:[@container(height<4.5rem)]:hidden"
        >
          {foldRepeats(shown).map((g) => (
            <Group
              key={g.key}
              group={g}
              you={you}
              onLookBack={onLookBack}
              faction={markOf(g, { seats, hirelings })}
            />
          ))}
        </ol>
      </section>
    </>
  );
}

function Group({
  group: { kind, lines, version, times },
  faction,
  you,
  onLookBack,
}: {
  group: LogGroup & { times: number };
  faction: string | undefined;
  you: Seat | null;
  onLookBack: (version: number) => void;
}) {
  const turn = kind === 'turn';
  return (
    <li
      className={
        turn
          ? 'mt-1 border-t border-line pt-2 font-semibold first:mt-0 first:border-0 first:pt-0'
          : 'flex gap-2'
      }
    >
      {!turn && faction && <PlayerMark faction={faction} className="size-6" />}
      <div className={`grid gap-0.5 ${kind === 'undo' || kind === 'rejoin' ? 'italic' : ''}`}>
        {lines.map(({ text, undone, touched }, i) => (
          // Lines are only ever added at the end.
          <p
            // biome-ignore lint/suspicious/noArrayIndexKey: the position is the identity
            key={i}
            className={undone ? 'text-muted' : ''}
            data-to-you={(!undone && you !== null && touched?.includes(you)) || undefined}
          >
            {undone ? (
              <>
                <span className="sr-only">Taken back: </span>
                <s>
                  <WithCards text={text} />
                </s>
              </>
            ) : turn && i === 0 ? (
              <button
                type="button"
                title="See the table as it was then"
                className="cursor-pointer text-left underline decoration-line underline-offset-2 hover:decoration-ink"
                onClick={() => onLookBack(version)}
              >
                {text}
              </button>
            ) : (
              <WithCards text={text} />
            )}
            {i === 0 && times > 1 && (
              <strong className="font-semibold whitespace-nowrap"> {times} times.</strong>
            )}
          </p>
        ))}
      </div>
    </li>
  );
}
