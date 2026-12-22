import type { PlayerView } from '@root/engine';
import { useEffect, useRef } from 'react';
import type { LogGroup } from '../lib/log.ts';
import { PlayerMark } from './PlayerMark.tsx';

export function Log({ groups, seats }: { groups: LogGroup[]; seats: PlayerView['seats'] }) {
  const list = useRef<HTMLOListElement>(null);
  const lines = groups.reduce((n, g) => n + g.lines.length, 0);
  const latest = groups.at(-1)?.lines.at(-1);

  // biome-ignore lint/correctness/useExhaustiveDependencies: follow the newest line
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [lines]);

  return (
    <section aria-labelledby="log-title" className="panel flex min-h-0 flex-col">
      <h2 id="log-title" className="border-b border-line px-3 py-2 text-sm font-semibold">
        Log
      </h2>
      {/* Only the newest line is announced. Reading out every change to a long list would never end. */}
      <p aria-live="polite" className="sr-only">
        {latest?.text}
      </p>
      <ol
        ref={list}
        className="relative grid min-h-0 flex-1 content-start gap-2 overflow-y-auto p-3 text-sm max-lg:max-h-96"
      >
        {groups.map((g) => (
          <Group key={g.key} group={g} faction={seats.find((s) => s.seat === g.seat)?.faction} />
        ))}
      </ol>
    </section>
  );
}

function Group({ group: { kind, lines }, faction }: { group: LogGroup; faction: string | undefined }) {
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
        {lines.map(({ text, undone }, i) => (
          // Lines are only ever added at the end.
          // biome-ignore lint/suspicious/noArrayIndexKey: the position is the identity
          <p key={i} className={undone ? 'text-muted' : ''}>
            {undone ? (
              <>
                <span className="sr-only">Taken back: </span>
                <s>{text}</s>
              </>
            ) : (
              text
            )}
          </p>
        ))}
      </div>
    </li>
  );
}
