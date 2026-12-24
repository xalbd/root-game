import { OFFERED_FACTIONS } from '@root/engine';
import { testAdvanced } from '../test/reach.tsx';

testAdvanced([
  [3, OFFERED_FACTIONS.filter((id) => id !== 'knaves')],
  [4, OFFERED_FACTIONS.filter((id) => id !== 'vagabond')],
]);
