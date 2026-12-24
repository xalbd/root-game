import { expect, test } from './fixtures.ts';
import { change, startGameWithKeepers, untilActing } from './play.ts';

test('the Keepers encamp, move out and gather a Retinue, with the relics in sight of all', async ({
  meet,
}) => {
  test.setTimeout(150_000);
  const { cats, birds, badgers, players } = await startGameWithKeepers(meet);
  for (const p of players) {
    for (const name of ['Ann', 'Bob', 'Kai']) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });
    // Only the types: nobody has turned one over yet (Law 15.3.1).
    const forest = p.page.locator('.forest > title', { hasText: 'Forest C' });
    await expect(forest).toHaveText(/figure|tablet|jewelry/);
    await expect(forest).not.toHaveText(/worth/);
  }

  await untilActing(badgers, players, 'Go to Daylight');
  const { page } = badgers;
  const ways = page.getByRole('group', { name: 'Waystations' });
  await ways.getByRole('button', { name: 'Waystation for tablets' }).first().click();
  await change(players, () => badgers.clearing('Rabbit 9').click());
  for (const p of [cats, birds])
    await expect(p.log).toContainText(/Kai placed a waystation for tablets in Rabbit 9/);
  await change(players, () => badgers.button('Go to Daylight').click());

  // The Faithful Retainer in the first column moves some of the warriors.
  // Those beside the waystation, because the others may have attacked in Mouse 5 by now.
  await page.locator('[data-grab^="warrior:"][data-from="clearing:c9"]').first().click();
  await page.locator('[data-arrow]').first().hover();
  // One warrior alone has no numbers to choose from.
  const way = page.locator('[data-destination]').first();
  await expect(way).toBeVisible();
  const amount = way.locator('[data-amount]').first();
  await change(players, async () => ((await amount.isVisible()) ? amount : way).click());
  await expect(cats.log).toContainText(/Kai used a Faithful Retainer to move\./);

  await untilActing(badgers, players, 'End turn');
  const retinue = page.getByRole('group', { name: 'Retinue' });
  await retinue
    .getByRole('button', { name: /Faithful Retainer/ })
    .last()
    .click();
  await change(players, () => retinue.getByRole('button', { name: 'Move', exact: true }).click());
  await expect(cats.log).toContainText(/Kai shifted a Faithful Retainer to their Move column\./);
});
