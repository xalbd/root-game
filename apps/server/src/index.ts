import { type CreateRoomReply, type ErrorReply, type JoinReply, joinRequest, roomCode } from '@root/protocol';
import { newRoomCode } from './random.ts';

export { GameRoom } from './gameRoom.ts';

const MAX_BODY_BYTES = 1024;
const CODE_ATTEMPTS = 5;

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (error) {
      console.error('Could not handle a request', error);
      return fail(500, { error: 'refused', detail: 'Something went wrong on the server.' });
    }
  },
} satisfies ExportedHandler<Env>;

const ok = (body: CreateRoomReply | JoinReply) => Response.json(body, { status: 201 });
const fail = (status: number, body: ErrorReply) => Response.json(body, { status });
const wrongMethod = () => fail(405, { error: 'bad-message', detail: 'Wrong method.' });

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return page(request, url, env);
  if (!sameSite(request.headers.get('Origin'), url)) {
    return fail(403, { error: 'bad-message', detail: 'Requests from other sites are not allowed.' });
  }
  if (url.pathname === '/api/rooms') {
    return request.method === 'POST' ? createRoom(request, env) : wrongMethod();
  }
  const [, rawCode, endpoint] = /^\/api\/rooms\/([^/]+)\/(players|ws)$/.exec(url.pathname) ?? [];
  if (!endpoint) return fail(404, { error: 'bad-message', detail: 'No such address.' });
  if (request.method !== (endpoint === 'ws' ? 'GET' : 'POST')) return wrongMethod();
  if (!(await allowed(env.ROOM_LIMIT, request))) return fail(429, { error: 'too-many-requests' });

  const code = roomCode.safeParse(rawCode);
  if (!code.success) return fail(404, { error: 'no-such-room' });
  const room = env.ROOMS.getByName(code.data);
  if (endpoint === 'ws') return room.fetch(request);

  const body = joinRequest.safeParse(await readJson(request));
  if (!body.success)
    return fail(400, { error: 'bad-message', detail: 'A name of 1 to 20 characters is needed.' });
  const reply = await room.join(body.data.name);
  if ('error' in reply) return fail(reply.error === 'no-such-room' ? 404 : 409, reply);
  return ok(reply);
}

/**
 * Every address is the same page, which finds its own way. A file that isn't there must not be: while a new version goes
 * live, a browser would take the page for a script.
 */
function page(request: Request, url: URL, env: Env): Promise<Response> | Response {
  if (/\.\w+$|^\/(assets|art)\//.test(url.pathname)) return new Response('Not found', { status: 404 });
  return env.ASSETS.fetch(new Request(new URL('/', url), request));
}

async function allowed(limit: RateLimit, request: Request): Promise<boolean> {
  const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  return (await limit.limit({ key })).success;
}

async function createRoom(request: Request, env: Env): Promise<Response> {
  const tries = (await allowed(env.CREATE_LIMIT, request)) ? CODE_ATTEMPTS : 0;
  for (let i = 0; i < tries; i++) {
    const code = newRoomCode();
    try {
      if (await env.ROOMS.getByName(code).create(code)) return ok({ code });
    } catch (error) {
      // While a new version goes live, a room can be out of reach for a moment. The next one may not be.
      if (i === tries - 1) throw error;
    }
  }
  return fail(429, { error: 'too-many-rooms' });
}

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Browsers always say where a WebSocket or a cross-site POST comes from. No origin means it isn't a browser,
 * so there is no player's session to misuse. In development, Vite and Wrangler use different local ports.
 */
function sameSite(origin: string | null, url: URL): boolean {
  if (origin === null) return true;
  const from = URL.parse(origin);
  if (!from) return false;
  return from.host === url.host || (LOCAL.has(from.hostname) && LOCAL.has(url.hostname));
}

/** Undefined if it is too long or isn't JSON. */
async function readJson(request: Request): Promise<unknown> {
  let text = '';
  let size = 0;
  const decoder = new TextDecoder();
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) return undefined;
    text += decoder.decode(chunk, { stream: true });
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
