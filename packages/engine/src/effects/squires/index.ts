import type { EffectModule } from '../../core/module.ts';
import { apprentice } from './apprentice.ts';
import { featherRufflers, spyNetwork } from './atOnce.ts';
import { boldLeadership, lookouts, miceInABush, tactician, theFaithful } from './battles.ts';
import { hiddenWarrens, riversteads, skyCouriers } from './birdsong.ts';
import { brazenDemagogue } from './demagogue.ts';
import { friendOf } from './friends.ts';
import { raidingParty, standardBearer, supplyTrain } from './goOn.ts';
import { shadowCouncil } from './shadowCouncil.ts';
import { silverTongue } from './silverTongue.ts';
import { squires } from './squires.ts';

/** The Squires and Disciples deck (Law 19.2). */
export const squiresEffects: EffectModule[] = [
  apprentice,
  boldLeadership,
  brazenDemagogue,
  featherRufflers,
  friendOf('fox', 'foxes'),
  friendOf('mouse', 'mice'),
  friendOf('rabbit', 'rabbits'),
  hiddenWarrens,
  lookouts,
  miceInABush,
  raidingParty,
  riversteads,
  shadowCouncil,
  silverTongue,
  skyCouriers,
  spyNetwork,
  squires('fox'),
  squires('mouse'),
  squires('rabbit'),
  standardBearer,
  supplyTrain,
  tactician,
  theFaithful,
];
