import { expect, test } from './fixtures.ts';
import { change, startGameWithCouncil, untilActing } from './play.ts';

test('the Council assembles with a card that everyone sees, and takes it back in the Evening', async ({
  meet,
}) => {
  test.setTimeout(150_000);
  const { cats, birds, bats, players } = await startGameWithCouncil(meet);
  for (const p of players)
    for (const name of ['Ann', 'Bob', 'Tia']) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });

  await untilActing(bats, players, 'Go to Daylight');
  const { page } = bats;
  await change(players, async () => {
    // Any card has a clearing of its suit without an assembly.
    await page.locator('[data-board]').getByRole('button', { name: 'Reveal', exact: true }).click();
    await bats.hand.locator('[data-grab^="card:"]').first().click();
  });
  await change(players, async () => {
    await page.locator('[data-board]').getByRole('button', { name: 'Assemble', exact: true }).click();
    await page.locator('[data-legal][data-drop^="clearing:"]').first().click();
    // Where they don't rule the card is lost, so that needs a second look.
    const { version } = bats;
    const sure = bats.button(/^Assemble in/);
    await expect.poll(async () => bats.version > version || (await sure.isVisible())).toBe(true);
    if (await sure.isVisible()) await sure.click();
  });
  for (const p of [cats, birds]) {
    await expect(p.log).toContainText(/Tia revealed /);
    await expect(p.log).toContainText(/Tia placed a closed assembly in /);
  }

  // Through a whole round, in which the assembly may begin to govern and be entreated.
  await change(players, () => bats.button('Go to Daylight').click());
  await untilActing(bats, players, 'Go to Daylight');
  await expect(cats.seat('Tia')).toContainText('Loyalists');
});
