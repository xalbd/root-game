import { expect, test } from './fixtures.ts';
import { change, startGameWithKnaves, untilActing } from './play.ts';

test('a Captain leads a Skunk out of the forest, and everybody sees who acts and where they are', async ({
  meet,
}) => {
  test.setTimeout(150_000);
  const { cats, birds, knaves, players } = await startGameWithKnaves(meet);
  for (const p of players) {
    for (const name of ['Ann', 'Bob', 'Nell']) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });
    await expect(
      p.page.locator('title', { hasText: /^Forest B\. .*the Thief and 1 warrior/ }),
    ).toBeAttached();
  }

  await untilActing(knaves, players, 'The Thief');
  const { page } = knaves;
  await change(players, () =>
    page
      .locator('[data-board]')
      .getByRole('button', { name: /^Ready the Thief/ })
      .click(),
  );
  await untilActing(knaves, players, 'Retire and go to Evening');
  await page.locator('[data-champion="thief"]').click();
  await page.locator('[data-arrow][data-drop="clearing:c6"]').hover();
  const beside = page.locator('[data-destination]');
  await expect(beside.locator('[data-amount="0"]')).toBeVisible();
  await change(players, async () => {
    await beside.locator('[data-amount="1"]').click();
    // A Dash or a Skirmish would lead there too.
    await knaves.actions.getByRole('button', { name: /^Move the Thief from forest B/ }).click();
  });
  for (const p of [cats, birds]) {
    await expect(p.log).toContainText('Nell readied the Thief, who acts this turn.');
    await expect(p.log).toContainText(/Nell moved 1 warrior and the Thief from forest B to Fox 6/);
    await expect(p.clearing('Fox 6')).toHaveAccessibleName(/the Thief/);
  }
});
