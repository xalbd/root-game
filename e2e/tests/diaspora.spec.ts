import { expect, test } from './fixtures.ts';
import { change, startGameWithDiaspora, untilActing } from './play.ts';

test('the Diaspora settles, which gives a clearing the frog suit, and provokes', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, birds, frogs, players } = await startGameWithDiaspora(meet);
  for (const p of players) {
    for (const name of ['Ann', 'Bob', 'Fern']) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });
    await expect(p.page.getByRole('region', { name: 'Shared supplies' })).toContainText('Pond 0');
    await expect(p.clearing('Rabbit 9')).toHaveAccessibleName(/counts as rabbit and frog/);
  }

  await untilActing(frogs, players, 'Go to Evening');
  const { page } = frogs;
  const board = page.locator('[data-board]');
  await change(players, async () => {
    await board.getByRole('button', { name: 'Provoke' }).click();
    await frogs.clearing('Rabbit 9').click();
    await frogs.button(/^Provoke: turn this enclave Militant in/).click();
  });
  for (const p of [cats, birds]) {
    await expect(p.log).toContainText(/Provoke: Fern turned over a Peaceful enclave in/);
    await expect(p.clearing('Rabbit 9')).toHaveAccessibleName(/counts as frog/);
  }
  await expect(cats.seat('Fern')).toContainText('A card scores');
});
