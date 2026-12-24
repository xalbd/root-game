import { send } from '../lib/store.ts';

/** Saves the others a wait. `short` is for the middle of a battle, where every line counts. Whoever attacks sees the same as always, and gets the answer after a while. */
export function NoAmbush({
  on,
  disabled,
  isOpen = false,
  short = false,
}: {
  on: boolean;
  disabled: boolean;
  /** Their hand lies open, so the others can see whether they have one. */
  isOpen?: boolean;
  short?: boolean;
}) {
  const [answer, secret] = on
    ? ['If you are attacked, the answer is no after a few seconds.', 'Nobody can tell that you chose this.']
    : ['Answers for you, so that nobody has to wait for you.', 'Nobody can tell.'];
  const help = isOpen ? answer : `${answer} ${secret}`;
  return (
    <label
      title={short ? help : undefined}
      className="flex basis-full cursor-pointer items-start gap-2 text-sm"
    >
      <input
        type="checkbox"
        className="mt-0.5 size-4 accent-ink"
        checked={on}
        disabled={disabled}
        onChange={(e) => send({ type: 'declineAmbushes', on: e.target.checked })}
      />
      <span>
        No ambushes until my next turn
        <span className={short ? 'sr-only' : 'block text-xs text-muted'}>{help}</span>
      </span>
    </label>
  );
}
