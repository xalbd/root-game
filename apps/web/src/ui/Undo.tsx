import type { RoomState } from '@root/protocol';
import { join, type Names } from '../lib/names.ts';
import { send } from '../lib/store.ts';

export function UndoButton({
  undo: { mode, request },
  version,
  disabled,
}: Pick<RoomState, 'undo' | 'version'> & { disabled: boolean }) {
  if (request) return null;
  const ask = mode === 'ask';
  return (
    <button
      type="button"
      className="btn shrink-0"
      disabled={disabled || mode === 'none'}
      title={ask ? undefined : 'Take back your last action'}
      aria-describedby={ask ? 'undo-help' : undefined}
      onClick={() => mode !== 'none' && send({ type: 'undo', expectedVersion: version, mode })}
    >
      {ask ? 'Ask to undo' : 'Undo'}
    </button>
  );
}

export function UndoHelp({ undo }: { undo: RoomState['undo'] }) {
  if (undo.mode !== 'ask' || undo.request) return null;
  return (
    <p id="undo-help" className="text-xs text-muted">
      Dice, a new card or another player's choice came after your last action, so everyone must agree.
    </p>
  );
}

interface RequestProps {
  request: NonNullable<RoomState['undo']['request']>;
  /** Your seat, or null when watching. */
  you: number | null;
  seats: number[];
  names: Names;
  disabled: boolean;
}

export function UndoRequest({ request, you, seats, names, disabled }: RequestProps) {
  const { id, by, approvals } = request;
  const mine = by === you;
  const agreed = approvals.map(names.seat);
  const undecided = seats.filter((s) => s !== by && !approvals.includes(s)).map(names.seat);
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
          and everything after it.
        </p>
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
