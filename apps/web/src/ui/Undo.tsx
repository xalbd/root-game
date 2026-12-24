import type { Seat } from '@root/engine';
import type { RoomState } from '@root/protocol';
import type { wouldUndo } from '../lib/log.ts';
import { join, type Names } from '../lib/names.ts';
import { send } from '../lib/store.ts';
import { WithPlaces } from './WithPlaces.tsx';

export function UndoButton({
  undo: { mode, request },
  version,
  action,
  isAlone,
  disabled,
}: Pick<RoomState, 'undo' | 'version'> & {
  /** What it takes back, in a sentence. */
  action: string | undefined;
  /** Only bots play along, and they always agree. */
  isAlone: boolean;
  disabled: boolean;
}) {
  if (request) return null;
  const ask = mode === 'ask' && !isAlone;
  const why = ask ? WHY_ASK : TAKE_BACK[mode === 'ask' ? 'more' : 'last'];
  const help = mode !== 'none' && action ? `${why} It was: ${action}` : why;
  return (
    <>
      <button
        type="button"
        className="btn shrink-0"
        disabled={disabled || mode === 'none'}
        title={help}
        aria-describedby={ask ? 'undo-help' : undefined}
        onClick={() => mode !== 'none' && send({ type: 'undo', expectedVersion: version, mode })}
      >
        {ask ? 'Ask to undo' : 'Undo'}
      </button>
      {ask && (
        <span id="undo-help" className="sr-only">
          {help}
        </span>
      )}
    </>
  );
}
const TAKE_BACK = {
  last: 'Take back your last action.',
  more: 'Take back your last action and everything after it.',
};
const WHY_ASK =
  "Dice, a new card or another player's choice came after your last action, so everyone must agree.";

interface RequestProps {
  request: NonNullable<RoomState['undo']['request']>;
  /** Your seat, or null when watching. */
  you: number | null;
  seats: number[];
  names: Names;
  /** What it takes back, if the log says so. */
  action: ReturnType<typeof wouldUndo>;
  disabled: boolean;
}

export function UndoRequest({ request, you, seats, names, action, disabled }: RequestProps) {
  const { id, by, approvals } = request;
  const mine = by === you;
  const name = (s: Seat) => (s === you ? 'you' : names.seat(s));
  const agreed = approvals.map(name);
  const undecided = seats.filter((s) => s !== by && !approvals.includes(s)).map(name);
  const canAnswer = you !== null && !mine && !approvals.includes(you);
  const answer = (approve: boolean) => send({ type: 'answerUndo', requestId: id, approve });
  return (
    <section
      aria-label="Request to undo"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border-2 border-ink bg-panel px-4 py-2"
    >
      <div role="status" className="min-w-0 flex-1 basis-64">
        <p className="font-semibold">
          {mine ? 'You asked' : `${names.seat(by)} asked`} to take back {mine ? 'your' : 'their'} last action
          {action?.isLast ? '.' : ' and everything after it.'}
        </p>
        {action && (
          <p>
            <WithPlaces text={action.did} />
          </p>
        )}
        <p className="text-sm text-muted">
          {agreed.length > 0 && `Agreed: ${join(agreed)}. `}
          {undecided.length > 0 && `Still to answer: ${join(undecided)}. `}
          Playing on cancels the request.
        </p>
      </div>
      {canAnswer && (
        <>
          <button type="button" className="btn btn-main" disabled={disabled} onClick={() => answer(true)}>
            Agree to undo
          </button>
          <button type="button" className="btn" disabled={disabled} onClick={() => answer(false)}>
            Decline
          </button>
        </>
      )}
      {mine && (
        <button type="button" className="btn" disabled={disabled} onClick={() => answer(false)}>
          Withdraw
        </button>
      )}
    </section>
  );
}
