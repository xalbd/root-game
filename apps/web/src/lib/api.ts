import type { CreateRoomReply, ErrorReply, JoinReply, JoinRequest } from '@root/protocol';
import { errorText } from './errors.ts';

/** Carries a message that can be shown as it is. */
export class ApiError extends Error {}

async function post<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.");
  }
  const reply: unknown = await response.json().catch(() => null);
  if (response.ok && reply) return reply as T;
  const isError = typeof reply === 'object' && reply !== null && 'error' in reply;
  throw new ApiError(
    isError ? errorText(reply as ErrorReply) : 'The server is having trouble. Try again in a moment.',
  );
}

export const createRoom = () => post<CreateRoomReply>('/api/rooms');
export const joinRoom = (code: string, request: JoinRequest) =>
  post<JoinReply>(`/api/rooms/${code}/players`, request);

/** False only if the server says so. When it can't be reached, we don't know. */
export async function roomExists(code: string): Promise<boolean> {
  try {
    const response = await fetch(`/api/rooms/${code}/ws`);
    const reply: ErrorReply | null = await response.json();
    return reply?.error !== 'no-such-room';
  } catch {
    return true;
  }
}
