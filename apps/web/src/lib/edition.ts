import { EXPANSIONS, isFactionIn, isInBoxes, MAPS } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { factionUi } from '../factions/index.ts';
import { join } from './names.ts';

/** What to tell somebody whose faction or map has just gone back into its box, whoever took the box away. */
export function lostWithBoxes(before: RoomState, now: RoomState): string | null {
  if (before.status !== 'lobby' || now.status !== 'lobby') return null;
  const mine = before.players.find((p) => p.id === now.you)?.faction;
  const faction = mine && !isFactionIn(now.boxes, mine) ? mine : null;
  const map = isInBoxes(now.boxes, 'maps', before.map) ? null : before.map;
  if (!faction && !map) return null;
  const nameOf = (id: string) => MAPS.find((m) => m.id === id)?.name;
  const from = EXPANSIONS.filter(
    (x) => (faction && x.factions.includes(faction)) || (map && x.maps.includes(map)),
  );
  const gone = [
    ...(faction ? [`the ${factionUi(faction).name}`] : []),
    ...(map ? [`the ${nameOf(map)} map`] : []),
  ];
  return [
    `${join(from.map((x) => x.name))} ${from.length > 1 ? 'were' : 'was'} taken out, and ${join(gone)} with it.`,
    ...(faction && !now.advanced?.from ? ['Choose another faction.'] : []),
    ...(map ? [`The map is now ${nameOf(now.map)}.`] : []),
  ].join(' ');
}
