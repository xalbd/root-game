import type { Past, PublicLogEntry } from '@root/protocol';
import { useEffect } from 'react';
import type { Names } from '../lib/names.ts';
import { askForPosition, backToNow, lookBack, positionsIn, setPlaying } from '../lib/replay.ts';
import { useRoom } from '../lib/store.ts';
import type { Headline } from '../lib/waiting.ts';
import { PHASES } from './Banner.tsx';

/** How long each position stays when they play by themselves. The pieces take a little over half of it to move. */
const STEP_MS = 1100;

interface Props {
  past: Past;
  /** The game without what was taken back. */
  played: PublicLogEntry[];
  names: Names;
  settingUp: boolean;
  /** How things stand now. */
  now: Headline;
}

/** Instead of the banner while someone looks at an earlier position. */
export function ReplayBar({ past, played, names, settingUp, now }: Props) {
  const { lookingAt, asking, status, playing } = useRoom();
  const positions = positionsIn(played);
  const last = positions.length - 1;
  const at = Math.max(
    0,
    positions.findLastIndex((v) => v <= (lookingAt ?? past.version)),
  );
  const go = (i: number, keepPlaying = false) => {
    const version = positions[i];
    if (i >= last || version === undefined) backToNow();
    else lookBack(version, keepPlaying);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever an answer or the connection came
  useEffect(askForPosition, [asking, status]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the next one is due some time after this one came
  useEffect(() => {
    if (!playing || asking) return;
    const timer = setTimeout(() => go(at + 1, true), STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, asking, past, at]);

  // The slider has its own arrow keys.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft' && at > 0) go(at - 1);
      if (e.key === 'ArrowRight') go(at + 1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const { turn } = past.view;
  const when = settingUp ? 'Setup' : `Turn ${turn.number}, ${names.seat(turn.seat)}, ${PHASES[turn.phase]}`;
  return (
    <section
      aria-label="Looking back"
      className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border-2 border-dashed border-ink bg-panel px-3 py-1 lg:h-10 lg:min-h-0 lg:flex-nowrap lg:py-0 lg:[&_.btn]:min-h-7.5 lg:[&_.btn]:py-0"
    >
      <h2 className="font-bold whitespace-nowrap lg:font-heading lg:text-xl lg:leading-none">Looking back</h2>
      <p className="min-w-52 text-sm lg:min-w-40 lg:truncate">{when}</p>
      <div className="flex gap-1">
        <button
          type="button"
          className="btn w-10 px-0"
          aria-label="One step back"
          title="One step back (left arrow key)"
          disabled={at === 0}
          onClick={() => go(at - 1)}
        >
          ◀
        </button>
        <button type="button" className="btn w-20" onClick={() => setPlaying(!playing)}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          className="btn w-10 px-0"
          aria-label="One step on"
          title="One step on (right arrow key)"
          onClick={() => go(at + 1)}
        >
          ▶
        </button>
      </div>
      <input
        type="range"
        className="h-8 min-w-24 flex-1 accent-ink"
        aria-label="Position in the game"
        aria-valuetext={when}
        min={0}
        max={last}
        value={at}
        onChange={(e) => go(Number(e.target.value))}
      />
      <p className="text-sm lg:min-w-0 lg:truncate">
        Now: <strong className="font-semibold">{now.title}</strong>
      </p>
      <button type="button" className="btn btn-main whitespace-nowrap" onClick={backToNow}>
        Back to now
      </button>
    </section>
  );
}
