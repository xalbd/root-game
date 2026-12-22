import type { RngState } from '@root/engine';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@root/protocol';

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** Uniform integer in [0, bound), without modulo bias. */
function randomInt(bound: number): number {
  const limit = Math.floor(0x1_0000_0000 / bound) * bound;
  for (;;) {
    const [n = 0] = crypto.getRandomValues(new Uint32Array(1));
    if (n < limit) return n % bound;
  }
}

/** About as long as someone takes to say no, so that nobody can tell who had said so in advance. */
export const thinkingTime = () => 2000 + randomInt(6000);

export function shuffle<T>(items: readonly T[]): T[] {
  const left = [...items];
  return items.flatMap(() => left.splice(randomInt(left.length), 1));
}

export const randomSeed = () => [...crypto.getRandomValues(new Uint32Array(4))] as RngState;

export const newRoomCode = () =>
  Array.from(
    { length: ROOM_CODE_LENGTH },
    () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)],
  ).join('');

export const newToken = () => hex(crypto.getRandomValues(new Uint8Array(24)));

export async function sha256(text: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}
