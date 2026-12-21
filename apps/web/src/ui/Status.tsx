import type { Status } from '../lib/connection.ts';
import { dismissNotice, reconnect, useRoom } from '../lib/store.ts';

const TEXT: Record<Status, string> = {
  connecting: 'Connecting…',
  live: 'Connected',
  waiting: 'Connection lost. Trying again…',
  stopped: 'Disconnected',
};

export function ConnectionStatus() {
  const status = useRoom((s) => s.status);
  const live = status === 'live';
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span
        role="status"
        className={`inline-flex items-center gap-1.5 ${live ? 'text-muted' : 'font-semibold'}`}
      >
        <span
          aria-hidden="true"
          className={`size-2.5 rounded-full border-2 border-current ${live ? 'bg-current' : ''}`}
        />
        {TEXT[status]}
      </span>
      {status === 'waiting' && (
        <button type="button" className="btn" onClick={reconnect}>
          Try now
        </button>
      )}
    </span>
  );
}

export function Notice() {
  const notice = useRoom((s) => s.notice);
  return (
    <div role="alert">
      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-ink bg-panel py-1.5 pr-1.5 pl-3">
          <p className="text-sm font-medium">{notice}</p>
          <button type="button" className="btn" onClick={dismissNotice}>
            Close
          </button>
        </div>
      )}
    </div>
  );
}
