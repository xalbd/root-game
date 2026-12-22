import type { Shape } from './types.ts';

const shape = (path: string, labelShift = 0): Shape => ({ path, labelShift });

/** Different enough to be told apart without their colours, and sized to look equally heavy. */
export const SHAPES = {
  circle: shape('M-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0z'),
  square: shape('M-.8-.9h1.6q.1 0 .1.1v1.6q0 .1-.1.1h-1.6q-.1 0-.1-.1v-1.6q0-.1.1-.1z'),
  triangle: shape('M-.12-1.12q.12-.2.24 0l1.08 1.86q.1.2-.12.2h-2.16q-.22 0-.12-.2z', 0.28),
  diamond: shape('M-.1-1.13q.1-.1.2 0l1.03 1.03q.1.1 0 .2l-1.03 1.03q-.1.1-.2 0l-1.03-1.03q-.1-.1 0-.2z'),
  /** A round head with two ears. */
  cat: shape(
    'M-.95-1.12q.02-.12.14-.06l.5.34a1.05 1.05 0 0 1 .62 0l.5-.34q.12-.06.14.06l.1.96a1.05 1.05 0 1 1-2.1 0z',
    0.08,
  ),
  /** A shield with a crest of three feathers. */
  bird: shape(
    'M-.98-.72l.42.14-.02-.5.4.3.18-.46.18.46.4-.3-.02.5.42-.14v.9q0 .62-.98 1.02q-.98-.4-.98-1.02z',
    0.04,
  ),
  /** A raccoon's head: small round ears, and cheeks that stick out. */
  raccoon: shape(
    'M-.78-.98q.36-.26.62.1h.32q.26-.36.62-.1q.2.24.06.6l.42.5l-.3.06l.18.34l-.36.04q-.3.56-.78.62q-.48-.06-.78-.62l-.36-.04l.18-.34l-.3-.06l.42-.5q-.14-.36.06-.6z',
    -0.02,
  ),
  /** A leaf with lobes and a stem. */
  leaf: shape(
    'M0-1.2q.42.14.5.52q.42-.02.5.36q.04.2-.08.38q.28.26.08.6q-.22.36-.9.3l.04.28h-.28l.04-.28q-.68.06-.9-.3q-.2-.34.08-.6q-.12-.18-.08-.38q.08-.38.5-.36q.08-.38.5-.52z',
    0.02,
  ),
};
