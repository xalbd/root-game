import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { openRoom, untilActing } from './play.ts';

test('a game with the Squires and Disciples deck, whose cards can be read in the lobby', async ({ meet }) => {
  test.setTimeout(150_000);
  const reader = await meet('Rae');
  await reader.open('/');
  await reader.button('Play against bots').click();
  await reader.button('Change deck').click();
  const sheet = reader.page.getByRole('dialog', { name: 'Decks' });
  await sheet.getByText('See its 18 cards').click();
  await expect(sheet.getByRole('img', { name: /^Coffin Makers \(Rabbit\)/ })).toBeVisible();
  await sheet.getByText('See its 23 cards').click();
  await expect(sheet.getByRole('img', { name: /^Mice-in-a-Bush \(Mouse\)/ })).toBeVisible();

  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties' };
  const { players } = await openRoom(meet, '/', factions, { deck: 'Squires & Disciples' });
  await untilActing(players[0] as Person, players);
  for (const p of players) await expect(p.map).toBeVisible();
});
