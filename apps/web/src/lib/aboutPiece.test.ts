import { CLOCKWORK, OFFERED_FACTIONS, type PlayerView } from '@root/engine';
import { expect, test } from 'vitest';
import { factionUi } from '../factions/index.ts';
import { hirelingUis } from '../hirelings/index.ts';
import { namesFor, realGame, roomFor } from '../test/fixtures.ts';
import { aboutPiece } from './aboutPiece.ts';
import { lawName } from './law.ts';

const game = realGame();
const view = roomFor(game, 0).view as PlayerView;
const names = namesFor(game);
/** The same game, as if this faction had been in the first seat. */
const playedBy = (faction: string): PlayerView => ({
  ...view,
  seats: view.seats.map((s) => (s.seat === 0 ? { ...s, faction } : s)),
});

/** Never on the map: the bot has no wood, and only warriors with a name are explained. */
const LEFT_OUT = ['clockwork-marquise wood', 'knaves warrior'];

test.each([...OFFERED_FACTIONS, ...CLOCKWORK])('every piece of the %s says what it does', (id) => {
  for (const name of Object.keys(factionUi(id).pieces)) {
    if (LEFT_OUT.includes(`${id} ${name}`)) continue;
    const { text, law = '' } = aboutPiece(`piece:token:${name}:0`, playedBy(id), names) ?? {};
    expect(text, name).toBeTruthy();
    expect(text, name).not.toMatch(/\byour?\b/i);
    expect(lawName(law), name).toMatch(CLOCKWORK.includes(id) ? /^Law of Rootbotics/ : /^Law \d/);
  }
});

test('so do those of hirelings', () => {
  for (const { id, pieces, onMap } of hirelingUis.values())
    for (const name of Object.keys(pieces)) expect(onMap?.[name]?.text, `${id} ${name}`).toBeTruthy();
});

test('a building says whose it is', () => {
  expect(aboutPiece('piece:building:sawmill:0', view, names)?.owner).toBe('Yours');
  expect(aboutPiece('piece:building:sawmill:0', { ...view, you: 1 }, names)).toMatchObject({
    title: 'Sawmill',
    owner: 'Ana (Marquise de Cat)',
    law: '6.4',
  });
});

test('a hidden plot says which it is only to whoever sees its face', () => {
  const corvids = playedBy('corvid');
  expect(aboutPiece('piece:token:plot:0', corvids, names)?.title).toBe('Plot');
  expect(aboutPiece('piece:token:bomb:0', corvids, names)?.title).toBe('Bomb (plot)');
});

test('slots, ruins and rulers say what they mean', () => {
  const ruin = view.clearings.find((c) => c.ruin)?.id;
  expect(aboutPiece('slot', view, names)?.title).toBe('Building slot');
  expect(aboutPiece(`ruin:${ruin}`, view, names)?.text).toMatch(/^Nothing can be built on it/);
  expect(aboutPiece('ruler:c1', view, names)?.title).toBe('You rule Fox 1');
  expect(aboutPiece('ruler:c1', { ...view, you: null }, names)?.title).toBe('Ana rules Fox 1');
  expect(aboutPiece('ruler:c1', view, names)?.text).toContain('nobody if there is a tie');
  // Whoever rules on a tie, or whatever anybody else has there, says so.
  for (const id of ['eyrie', 'cult', 'clockwork-eyrie', 'clockwork-cult'])
    expect(aboutPiece('ruler:c1', playedBy(id), names)?.text).not.toContain('nobody');
});

test('there is nothing to say about ordinary warriors', () => {
  expect(aboutPiece('warrior:0', view, names)).toBeNull();
});
