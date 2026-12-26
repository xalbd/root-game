import type { ReactNode } from 'react';
import type { Status } from '../lib/connection.ts';
import { dismissNotice, reconnect, useRoom } from '../lib/store.ts';

const TEXT: Record<Status, string> = {
  connecting: 'Connecting…',
  live: 'Connected',
  waiting: 'Connection lost. Trying again…',
  stopped: 'Disconnected',
};

/** `isBrief`: on a desktop only a dot, as long as all is well. */
export function ConnectionStatus({ isBrief = false }: { isBrief?: boolean }) {
  const status = useRoom((s) => s.status);
  const live = status === 'live';
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span
        role="status"
        title={isBrief && live ? TEXT[status] : undefined}
        className={`inline-flex items-center gap-1.5 ${live ? 'text-muted' : 'font-semibold'}`}
      >
        <span
          aria-hidden="true"
          className={`size-2.5 rounded-full border-2 border-current ${live ? 'bg-current' : ''}`}
        />
        <span className={isBrief && live ? 'lg:sr-only' : ''}>{TEXT[status]}</span>
      </span>
      {status === 'waiting' && (
        <button type="button" className="btn" onClick={reconnect}>
          Try now
        </button>
      )}
    </span>
  );
}

/** Messages about the room as a whole, and what just went wrong. */
export function Notice() {
  const { notice, status, room } = useRoom();
  return (
    <div
      role="alert"
      className="grid gap-2 in-[.before-game]:sticky in-[.before-game]:top-2 in-[.before-game]:z-20 in-[.before-game]:empty:-mt-3"
    >
      {status === 'stopped' && (
        <Message text="This room is open in too many tabs, so this one was disconnected and may be out of date.">
          <button type="button" className="btn" onClick={reconnect}>
            Reconnect
          </button>
        </Message>
      )}
      {room?.readOnly && (
        <Message text="This room was saved by a different version of the rules. Nobody can play in it any more." />
      )}
      {notice && (
        <Message text={notice}>
          <button type="button" className="btn" onClick={dismissNotice}>
            Close
          </button>
        </Message>
      )}
    </div>
  );
}

function Message({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg border-2 border-ink bg-panel py-1.5 pr-1.5 pl-3">
      <p className="text-sm font-medium">{text}</p>
      {children}
    </div>
  );
}
