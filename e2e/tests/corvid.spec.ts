import { expect, test } from './fixtures.ts';
import { change, startGameWithCorvids, untilActing } from './play.ts';

test('a plot is hidden from the others until somebody guesses what it is', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, birds, crows, players } = await startGameWithCorvids(meet);
  for (const p of players)
    for (const name of ['Ann', 'Bob', 'Cora']) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });

  // A piece of their own board, then a clearing.
  await untilActing(crows, players, 'Go to Evening');
  const bomb = crows.page.getByRole('button', { name: 'Bomb: 2 left to place' });
  await bomb.click();
  await change(players, () => crows.clearing('Fox 6').click());
  await expect(crows.clearing('Fox 6')).toHaveAccessibleName(/a bomb \(hidden from the others\)/);
  await expect(crows.page.getByRole('button', { name: 'Bomb: 1 left to place' })).toBeVisible();
  for (const p of [cats, birds]) {
    await expect(p.clearing('Fox 6')).toHaveAccessibleName(/Cora: a plot/);
    await expect(p.log).toContainText('Cora placed a plot in');
    await expect(p.page.locator('body')).not.toContainText(/bomb/i);
  }
});
