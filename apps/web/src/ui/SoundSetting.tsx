import { setSound, useSound } from '../lib/soundSetting.ts';
import { SIGNALS } from '../lib/sounds.ts';
import { play } from '../lib/speaker.ts';

/** In the bar with the other buttons, because it is needed at once when somebody calls. */
export function SoundButton() {
  const on = useSound((s) => s.on);
  return (
    <button
      type="button"
      className="btn px-2"
      aria-label="Sound"
      aria-pressed={on}
      title={on ? 'Turn the sound off' : 'Turn the sound on'}
      onClick={() => setSound({ on: !on })}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor" strokeLinejoin="round" />
        <path d={on ? 'M15.5 9a4.5 4.5 0 0 1 0 6M18 6a9 9 0 0 1 0 12' : 'M16 9.5l5 5M21 9.5l-5 5'} />
      </svg>
    </button>
  );
}

export function SoundSetting() {
  const { on, volume } = useSound();
  return (
    <div className="grid gap-1.5">
      <h2 className="font-semibold">Sound</h2>
      <p className="text-sm text-muted">
        Pieces, cards and dice, and a few notes when it's your turn or somebody waits for your answer.
      </p>
      <label className="flex items-center gap-2 text-sm">
        Volume
        <input
          type="range"
          className="min-w-0 flex-1 accent-ink"
          min={0}
          max={100}
          step={5}
          disabled={!on}
          value={Math.round(volume * 100)}
          onChange={(e) => {
            setSound({ volume: Number(e.target.value) / 100 });
            play([{ what: 'wood', after: 0, loud: 1 }]);
          }}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn w-fit" onClick={() => setSound({ on: !on })}>
          {on ? 'Turn sound off' : 'Turn sound on'}
        </button>
        <button type="button" className="btn w-fit" disabled={!on} onClick={() => play(SIGNALS.turn)}>
          Try it
        </button>
      </div>
    </div>
  );
}
