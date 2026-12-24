import type { CardInfo } from '../core/types.ts';
import { ambush, dominance, effect } from './cards.ts';

/*
 * The cards that the Lilypad Diaspora shuffles into the deck (Law 16.2.2). Names, text, costs and which effects last are
 * read off Leder's own pictures at https://github.com/LederCards/cards. There are two Militias, which makes 14.
 */
const laborers = (name: string, suit: 'fox' | 'rabbit' | 'mouse') =>
  effect(
    'frog',
    name,
    1,
    [suit],
    `At start of Evening, you may craft with Peaceful enclaves in ${suit} clearings, even if used to craft in earlier steps.`,
  );

export const frogCards: CardInfo[] = [
  ...ambush('frog', 1).map((card) => ({
    ...card,
    kind: 'ambush' as const,
    sinks: true as const,
    text: "In battle in a matching clearing, you may spend this to ambush: As defender, deal 2 hits immediately. As attacker, cancel the defender's ambush. Discard this to the Pond bottom.",
  })),
  {
    ...dominance('frog', ''),
    text: "At start of Birdsong, you win the game if you rule at least 2 river enclaves. When enclaves are defending, your warriors add to the Diaspora's, taking hits after theirs, unless you're attacking.",
  },
  ...laborers('Fox Laborers', 'fox'),
  ...laborers('Rabbit Laborers', 'rabbit'),
  ...laborers('Mouse Laborers', 'mouse'),
  ...effect(
    'frog',
    'Companions',
    1,
    ['any', 'frog'],
    'You may spend or reveal a frog card (even ambush) as another suit (even bird). If you do, discard this.',
  ),
  ...effect(
    'frog',
    'Frog Partisans',
    1,
    ['frog'],
    'In battle in frog clearings, you may deal one extra hit, then discard all your cards except frogs.',
  ),
  ...effect(
    'frog',
    'Advocates',
    1,
    ['any', 'frog'],
    'At start of Birdsong, you must choose a clearing suit except frog and score 1 point per matching Peaceful enclave you rule, then discard this.',
  ),
  ...effect(
    'frog',
    'Stewards',
    1,
    ['any'],
    'Draw and craft the top Pond card at no crafting cost. Discard this.',
    false,
  ),
  ...effect(
    'frog',
    'Settlers',
    1,
    ['frog'],
    'Force the Diaspora to move once as you choose. Discard this.',
    false,
  ),
  ...effect(
    'frog',
    'Agitators',
    1,
    ['frog'],
    'Force the Diaspora to battle where you choose against a defender you choose. Discard this.',
    false,
  ),
  ...effect(
    'frog',
    'Militias',
    2,
    ['frog'],
    'Flip a Peaceful enclave to Militant or place a Militant enclave in a clearing with no enclaves. Discard this.',
    false,
  ),
  ...effect(
    'frog',
    'Assimilationists',
    1,
    ['any', 'any'],
    'Remove a Peaceful enclave you rule to draw 1 card and force the Diaspora to draw 1 card. Ignore Fears Come to Pass. Discard this.',
    false,
  ),
];
