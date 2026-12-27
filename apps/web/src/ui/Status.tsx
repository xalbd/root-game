import type { ReactNode } from 'react';
import type { Status } from '../lib/connection.ts';
import { dismissNotice, reconnect, useRoom } from '../lib/store.ts';

const TEXT: Record<Status, string> = {
  connecting: 'Connecting…',
  live: 'Connected',
  waiting: 'Connection lost. Trying again…',
  stopped: 'Disconnected',
};

/** The words or the ping beside it say the same. Only a filled dot is connected. */
const COLOR: Record<Status, string> = {
  connecting: 'border-current',
  live: 'border-[#1d6b34] bg-[#35a853]',
  waiting: 'border-[#c1272d]',
  stopped: 'border-[#c1272d]',
};

/** `isBrief`: on a desktop only a dot and the ping, as long as all is well, and on a phone no ping. */
export function ConnectionStatus({ isBrief = false }: { isBrief?: boolean }) {
  const status = useRoom((s) => s.status);
  const ping = useRoom((s) => s.ping);
  const live = status === 'live';
  const isLost = status === 'waiting' || status === 'stopped';
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-sm ${isBrief ? 'lg:mr-auto' : ''} ${isBrief && isLost ? 'lg:basis-full lg:justify-between' : ''}`}
    >
      <span
        role="status"
        title={live && (isBrief || ping !== null) ? TEXT[status] : undefined}
        className={`inline-flex items-center gap-1.5 ${live ? 'text-muted' : 'font-semibold'}`}
      >
        <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full border-2 ${COLOR[status]}`} />
        {/* The ping takes its place. Beside it, it could wrap and move what somebody is about to click. */}
        <span className={!live ? '' : isBrief ? 'lg:sr-only' : ping !== null ? 'sr-only' : 'text-xs'}>
          {TEXT[status]}
        </span>
      </span>
      {/* Outside of the status, or a screen reader would read out every change. */}
      {live && ping !== null && (
        <span
          title="Ping: how long the server takes to answer you"
          className={`text-xs whitespace-nowrap text-muted tabular-nums ${isBrief ? 'max-lg:hidden' : ''}`}
        >
          {ping < 1000 ? `${ping} ms` : `${(ping / 1000).toFixed(1)} s`}
        </span>
      )}
      {status === 'waiting' && (
        <button type="button" className="btn whitespace-nowrap" onClick={reconnect}>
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
