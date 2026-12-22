import type { RngState } from './types.ts';

/** sfc32: small, fast, 128 bits of state. Not cryptographic, but the state never leaves the server. */
export function nextUint32(s: RngState): [number, RngState] {
  let [a, b, c, d] = s;
  const t = (((a + b) | 0) + d) | 0;
  d = (d + 1) | 0;
  a = b ^ (b >>> 9);
  b = (c + (c << 3)) | 0;
  c = (c << 21) | (c >>> 11);
  c = (c + t) | 0;
  return [t >>> 0, [a, b, c, d]];
}

/** Uniform integer in [0, bound), without modulo bias. */
export function nextInt(s: RngState, bound: number): [number, RngState] {
  const limit = Math.floor(0x1_0000_0000 / bound) * bound;
  let state = s;
  for (;;) {
    const [n, next] = nextUint32(state);
    state = next;
    if (n < limit) return [n % bound, state];
  }
}

export function shuffled<T>(s: RngState, items: readonly T[]): [T[], RngState] {
  const out = [...items];
  let state = s;
  for (let i = out.length - 1; i > 0; i--) {
    const [j, next] = nextInt(state, i + 1);
    state = next;
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return [out, state];
}

/** Stir a seed so that similar seeds give unrelated sequences. */
export function seedRng(seed: RngState): RngState {
  let state: RngState = [seed[0] | 0, seed[1] | 0, seed[2] | 0, seed[3] | 0];
  for (let i = 0; i < 16; i++) state = nextUint32(state)[1];
  return state;
}
