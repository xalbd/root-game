import { CLOSE_REPLACED, type ClientMessage, type ServerMessage } from '@root/protocol';

/**
 * connecting  a socket is opening, or open but the server hasn't sent the game yet
 * live        the latest state is on screen and choices can be sent
 * waiting     the connection dropped; another attempt is scheduled
 * stopped     closed on purpose, by us or to make room for a newer socket. Only `restart` opens it again.
 */
export type Status = 'connecting' | 'live' | 'waiting' | 'stopped';

export interface ConnectionOptions {
  url: string;
  /** Asked again for every socket, since the token can change. */
  token: () => string | null;
  onMessage: (m: ServerMessage) => void;
  onStatus: (s: Status) => void;
  /** How long the server just took to answer, in milliseconds. */
  onPing?: (ms: number) => void;
  /** The server turned a socket down. Browsers don't say why. */
  onRefused?: () => void;
  random?: () => number;
}
export type Connection = ReturnType<typeof connect>;

const FIRST_DELAY_MS = 500;
const MAX_DELAY_MS = 30_000;
/** A socket can look open after sleep or a network change while nothing gets through, so check now and then. */
const PING_EVERY_MS = 10_000;
/** Not at once, while the page is still busy drawing the game, which would count as a slow answer. */
const FIRST_PING_MS = 1_000;
const ANSWER_TIMEOUT_MS = 8_000;

/** Doubles each time. The random half stops everyone reconnecting at once after a server restart. */
export function retryDelay(attempt: number, random: () => number): number {
  const full = Math.min(MAX_DELAY_MS, FIRST_DELAY_MS * 2 ** attempt);
  return full / 2 + (random() * full) / 2;
}

export function connect(options: ConnectionOptions) {
  const { url, token, onMessage, onStatus, onPing, onRefused, random = Math.random } = options;
  let socket: WebSocket | null = null;
  let status: Status = 'connecting';
  let attempt = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let answer: ReturnType<typeof setTimeout> | undefined;
  /** For a ping, which doesn't show that a choice arrived. */
  let silence: ReturnType<typeof setTimeout> | undefined;
  let firstPing: ReturnType<typeof setTimeout> | undefined;
  /** When each ping without an answer was sent. Answers come in the same order. */
  let pinged: number[] = [];

  const setStatus = (next: Status) => {
    status = next;
    onStatus(next);
  };

  function drop() {
    clearTimeout(retry);
    clearTimeout(answer);
    clearTimeout(silence);
    clearTimeout(firstPing);
    pinged = [];
    const old = socket;
    socket = null; // first, so that the handlers below ignore anything the old socket still does
    old?.close();
  }

  function open() {
    drop();
    setStatus('connecting');
    const current = new WebSocket(url);
    socket = current;
    expectAnswer();
    let opened = false;
    current.onopen = () => {
      if (socket !== current) return;
      opened = true;
      const t = token();
      current.send(JSON.stringify({ type: 'hello', ...(t ? { token: t } : {}) } satisfies ClientMessage));
    };
    current.onmessage = (e) => {
      if (socket !== current) return;
      clearTimeout(silence);
      if (e.data === 'pong') {
        const at = pinged.shift();
        if (at !== undefined) onPing?.(Math.round(performance.now() - at));
        return;
      }
      clearTimeout(answer);
      const message = parse(e.data);
      if (!message) return;
      if (message.type === 'state') {
        attempt = 0;
        if (status !== 'live') {
          setStatus('live');
          firstPing = setTimeout(check, FIRST_PING_MS);
        }
      } else if (message.type === 'error' && status !== 'live') {
        // Our hello was refused, so no state is coming on this socket.
        scheduleRetry();
      }
      onMessage(message);
    };
    current.onclose = ({ code }) => {
      if (socket !== current) return;
      if (code === CLOSE_REPLACED) {
        // Reconnecting would push out another tab, which would push out this one.
        drop();
        return setStatus('stopped');
      }
      scheduleRetry();
      if (!opened) onRefused?.();
    };
  }

  function scheduleRetry() {
    drop();
    setStatus('waiting');
    retry = setTimeout(open, retryDelay(attempt++, random));
  }

  function expectAnswer() {
    clearTimeout(answer);
    answer = setTimeout(scheduleRetry, ANSWER_TIMEOUT_MS);
  }

  /** A dropped network rarely closes the socket, so start again as soon as the browser is back online. */
  const onOnline = () => {
    if (status !== 'stopped') open();
  };
  const onOffline = () => {
    if (status !== 'stopped') scheduleRetry();
  };
  const onVisibility = () => {
    if (document.hidden) return;
    if (status === 'waiting') open();
    else check();
  };
  /** The server answers "pong" without waking the room. */
  function check() {
    if (status !== 'live') return;
    // While it is closing, the browser would only complain. Its end arrives in a moment.
    if (socket?.readyState === WebSocket.OPEN) {
      pinged.push(performance.now());
      socket.send('ping');
    }
    clearTimeout(silence);
    silence = setTimeout(scheduleRetry, ANSWER_TIMEOUT_MS);
  }
  const heartbeat = setInterval(check, PING_EVERY_MS);
  addEventListener('online', onOnline);
  addEventListener('offline', onOffline);
  document.addEventListener('visibilitychange', onVisibility);

  open();
  return {
    /** Returns false when not connected. Never queues: by the time it was sent, the game may have changed. */
    send(message: ClientMessage): boolean {
      if (status !== 'live' || socket?.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify(message));
      expectAnswer();
      return true;
    },
    /** Reconnect now, for example with a new token. */
    restart: open,
    stop() {
      clearInterval(heartbeat);
      removeEventListener('online', onOnline);
      removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      drop();
      setStatus('stopped');
    },
  };
}

/** Null for anything that isn't a message. */
function parse(data: unknown): ServerMessage | null {
  try {
    const m = JSON.parse(String(data));
    return typeof m?.type === 'string' ? m : null;
  } catch {
    return null;
  }
}
