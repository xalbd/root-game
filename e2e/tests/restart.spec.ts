import { OwnServer, PORT } from '../server.ts';
import { expect, test } from './fixtures.ts';
import { attackInTheMiddle, change, startGame } from './play.ts';

const server = new OwnServer(PORT + 1, 'restart');
test.beforeAll(() => server.start());
test.afterAll(() => server.remove());

test('a game survives a crash of the server', async ({ meet }) => {
  const { first, second, players } = await startGame(meet, server.url);
  await change(players, () => first.button('Draw a card').click());
  await change(players, () => attackInTheMiddle(first, second));
  const hands = await Promise.all(players.map((p) => p.cards()));

  await server.crash();
  for (const p of players)
    await expect(p.page.getByText('Connection lost, so this may be out of date')).toBeVisible();
  await expect(second.button('No ambush')).toBeDisabled();
  await server.start();
  for (const p of players) {
    await expect(p.page.getByRole('status').filter({ hasText: 'Connected' })).toBeVisible({
      timeout: 40_000,
    });
    // Browsers report every failed attempt to connect. From here on, that is a mistake again.
    p.problems = p.problems.filter((text) => text.startsWith('exception'));
  }

  expect(await Promise.all(players.map((p) => p.cards()))).toEqual(hands);
  await change(players, () => second.button('No ambush').click());
  await expect(first.log).toContainText(`${second.name} played no ambush.`);
  await expect(first.actions.getByRole('heading')).toHaveText('Choose an action (1 left)');
});
