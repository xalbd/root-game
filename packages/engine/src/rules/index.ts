import type { Handlers } from '../core/module.ts';
import { battle } from './battle.ts';
import { drawAndDiscardFrame, drawFrame } from './cards.ts';
import { craft } from './craft.ts';
import { offer } from './phaseActions.ts';
import { setup } from './setup.ts';
import { triggers } from './triggers.ts';
import { turn } from './turn.ts';

/** Frames that every game has. */
export const sharedFrames: Handlers = {
  setup,
  turn,
  offer,
  battle,
  craft,
  triggers,
  draw: drawFrame,
  drawAndDiscard: drawAndDiscardFrame,
};
