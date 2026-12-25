import { testCharacters, testReach } from '../test/reach.tsx';

/** The Arbiter's swords are for others, who fight each other often enough only at a full table. */
testCharacters(
  ['vagrant', 'arbiter', 'scoundrel', 'adventurer', 'harrier', 'ronin', 'cheat', 'gladiator', 'jailor'],
  ['vagabond', 'riverfolk', 'marquise', 'eyrie'],
  /instigate|coerce|battle\.effect|scorch|improvise|glide|con$|duel/,
);

/** Law 9.7. */
testReach([[['vagabond', 'hundreds', 'vagabond-2'], 2]]);
