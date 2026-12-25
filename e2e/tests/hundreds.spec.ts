import { expect, test } from './fixtures.ts';
import { change, startGameWithHundreds, untilActing } from './play.ts';

test('the warlord leads as many as they like, and has a new mood every turn', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, birds, rats, players } = await startGameWithHundreds(meet);
  for (const p of players)
    for (const name of ['Ann', 'Bob', 'Rex']) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });

  await untilActing(rats, players, 'Go on to advance');
  await change(players, async () => {
    await rats.button('Go on to advance').click();
    // They could still command once, so they are asked again.
    await rats.actions.getByRole('button', { name: 'Go on to advance' }).click();
  });
  const { page } = rats;
  await page.locator('[data-champion][data-from="clearing:c9"]').click();
  await page.locator('[data-arrow][data-drop="clearing:c5"]').hover();
  const beside = page.locator('[data-destination]');
  await expect(beside.locator('[data-amount="0"]')).toBeVisible();
  // The number on the arrow is of all who go, with the warlord.
  await beside.locator('[data-amount="2"]').hover();
  await expect(page.locator('[data-arrow][data-aim] text')).toHaveText('3');
  await change(players, () => beside.locator('[data-amount="2"]').click());
  for (const p of [cats, birds])
    await expect(p.log).toContainText(/Rex moved 2 warriors and the warlord from Rabbit 9 .*to Mouse 5/);

  await untilActing(rats, players, 'Go on to advance');
  await expect(cats.log).toContainText(/Rex's warlord is \w+ now\./);
});
