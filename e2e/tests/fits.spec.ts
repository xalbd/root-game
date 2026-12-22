import { expect, test } from './fixtures.ts';
import { change, choose, startGameOfFour, whoDecides } from './play.ts';

test('in a battle, everything beside the map is in sight, and the log follows after it', async ({ meet }) => {
  const { players } = await startGameOfFour(meet);
  /** How far this part of the page can be scrolled further down. */
  const below = (page: (typeof players)[number]['page'], selector: string) =>
    page.locator(selector).evaluate((x) => x.scrollHeight - x.clientHeight - x.scrollTop);

  for (;;) {
    const asked = await whoDecides(players);
    const isAmbush = await asked.actions.getByText('You are being attacked').isVisible();
    if (isAmbush) {
      await asked.button('Hide the list of choices').click();
      expect(await below(asked.page, '[data-part="log"]')).toBeLessThanOrEqual(1);
      await expect(asked.log).toBeHidden();
      await asked.button('All choices').click();
    }
    await change(players, () => choose(asked));
    if (!isAmbush) continue;
    for (const { log, page } of players) {
      if (!(await log.isVisible())) continue;
      expect(await below(page, '[aria-labelledby="log-title"] ol')).toBeLessThanOrEqual(1);
      if (await page.locator('[data-part="actions"]').getByRole('button').count()) continue;
      const { height = 0 } = (await log.boundingBox()) ?? {};
      expect(height, 'height of the log beside a battle').toBeGreaterThan(110);
    }
    return;
  }
});
