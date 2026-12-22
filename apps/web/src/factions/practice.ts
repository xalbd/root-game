import { SHAPES } from './shapes.ts';
import type { FactionUi } from './types.ts';

const look = (id: string, color: FactionUi['color'], shape: keyof typeof SHAPES): FactionUi => ({
  id,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  color,
  shape: SHAPES[shape],
  emblem: 'M12 2l3 7h7l-6 4.5 2.5 7.5-6.5-4.5-6.5 4.5 2.5-7.5-6-4.5h7z',
  pieces: {},
  deciding: { 'turn.action': 'choosing an action' },
  actions: { move: 'Move', battle: 'Battle', recruit: 'Recruit', draw: 'Draw a card' },
  piles: {},
  sentence: () => null,
});

/** The engine's stand-in factions, for tests. */
export const practice = [
  look('orange', 'orange', 'circle'),
  look('blue', 'blue', 'square'),
  look('green', 'green', 'triangle'),
  look('grey', 'grey', 'diamond'),
];
