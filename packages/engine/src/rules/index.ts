import type { Handlers } from '../core/module.ts';
import { battle } from './battle.ts';
import { drawAndDiscardFrame, drawFrame } from './cards.ts';
import { craft } from './craft.ts';
import { landmarkSetup } from './landmarks.ts';
import { leap } from './leap.ts';
import { offer } from './phaseActions.ts';
import { LEAP } from './queries.ts';
import { setup } from './setup.ts';
import { triggers } from './triggers.ts';
import { turn } from './turn.ts';

/** Frames that every game has. */
export const sharedFrames: Handlers = {
  setup,
  landmarks: landmarkSetup,
  turn,
  offer,
  [LEAP]: leap,
  battle,
  craft,
  triggers,
  draw: drawFrame,
  drawAndDiscard: drawAndDiscardFrame,
};
