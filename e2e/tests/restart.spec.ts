import { OwnServer, PORT } from '../server.ts';
import { expect, test } from './fixtures.ts';
import { change, startGame, untilActing } from './play.ts';

const server = new OwnServer(PORT + 1, 'restart');
test.beforeAll(() => server.start());
test.afterAll(() => server.remove());

test('a game survives a crash of the server', async ({ meet }) => {
  const { cats, players } = await startGame(meet, server.url);
  await untilActing(cats, players);
  await change(players, () => cats.button(/^Recruit/).click());
  const hands = await Promise.all(players.map((p) => p.cards()));

  await server.crash();
  for (const p of players)
    await expect(p.page.getByText('Connection lost, so this may be out of date')).toBeVisible();
  await expect(cats.button('End turn')).toBeDisabled();
  await server.start();
  for (const p of players) {
    await expect(p.page.getByRole('status').filter({ hasText: 'Connected' })).toBeVisible({
      timeout: 40_000,
    });
    // Browsers report every failed attempt to connect. From here on, that is a mistake again.
    p.problems = p.problems.filter((text) => text.startsWith('exception'));
  }

  expect(await Promise.all(players.map((p) => p.cards()))).toEqual(hands);
  await expect(cats.actions.getByRole('heading')).toContainText('2 left');
  await cats.button('End turn').click();
  await change(players, () => cats.button('End turn').click());
  for (const p of players) await expect(p.log).toContainText(/(Ann|You) drew/);
});
