import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { change, startGameWithCorvids, untilActing } from './play.ts';

async function firstOpen(player: Person, places: string[]): Promise<string> {
  for (const place of places) {
    if ((await player.clearing(place).getAttribute('data-legal')) !== null) return place;
  }
  throw new Error(`none of ${places.join(', ')} can be chosen`);
}

test('a plot is hidden from the others until somebody guesses what it is', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, birds, crows, players } = await startGameWithCorvids(meet);
  for (const p of players)
    for (const name of ['Ann', 'Bob', 'Cora']) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });

  // A piece of their own board, then a clearing.
  await untilActing(crows, players, 'Go to Evening');
  const bomb = crows.page.getByRole('button', { name: 'Bomb: 2 left to place' });
  await bomb.click();
  // From then on the map tells which clearings are open.
  await expect(crows.actions).toContainText('Place a bomb in');
  // Where they still have a warrior: the others may have chased some of them away by now.
  const place = await firstOpen(crows, ['Fox 6', 'Mouse 7', 'Rabbit 2', 'Rabbit 4', 'Fox 8', 'Mouse 3']);
  await change(players, () => crows.clearing(place).click());
  await expect(crows.clearing(place)).toHaveAccessibleName(/a bomb \(hidden from the others\)/);
  await expect(crows.page.getByRole('button', { name: 'Bomb: 1 left to place' })).toBeVisible();
  for (const p of [cats, birds]) {
    // A warrior of theirs may stand beside it, if they mustered one there before.
    await expect(p.clearing(place)).toHaveAccessibleName(/Cora: (\d+ warriors?, )?a plot/);
    await expect(p.log).toContainText('Cora placed a plot in');
    await expect(p.page.locator('body')).not.toContainText(/bomb/i);
  }
});
