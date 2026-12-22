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
};
