import type { Handlers } from '../core/module.ts';
import { advancedSetup } from './advancedSetup.ts';
import { battle } from './battle.ts';
import { drawAndDiscardFrame, drawFrame } from './cards.ts';
import { craft } from './craft.ts';
import { hirelingSetup, hirelingTurn, placeFrame } from './hirelings.ts';
import { landmarkSetup } from './landmarks.ts';
import { leap } from './leap.ts';
import { offer } from './phaseActions.ts';
import { LEAP } from './queries.ts';
import { lookUnder } from './ruins.ts';
import { setup } from './setup.ts';
import { triggers } from './triggers.ts';
import { turn } from './turn.ts';

/** Frames that every game has. */
export const sharedFrames: Handlers = {
  setup,
  'setup.advanced': advancedSetup,
  landmarks: landmarkSetup,
  'hirelings.setup': hirelingSetup,
  'hirelings.turn': hirelingTurn,
  'hirelings.place': placeFrame,
  turn,
  offer,
  [LEAP]: leap,
  'ruin.search': lookUnder,
  battle,
  craft,
  triggers,
  draw: drawFrame,
  drawAndDiscard: drawAndDiscardFrame,
};
