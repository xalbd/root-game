import { expect, test } from './fixtures.ts';
import { change, choose, startGameOfFour, whoDecides } from './play.ts';

test('everyone is in sight on a laptop, and in a battle everything beside the map is', async ({ meet }) => {
  test.setTimeout(120_000); // four players, until the dice and cards bring an ambush question
  const { players } = await startGameOfFour(meet);
  /** How far this part of the page can be scrolled further down. */
  const below = (page: (typeof players)[number]['page'], selector: string) =>
    page.locator(selector).evaluate((x) => x.scrollHeight - x.clientHeight - x.scrollTop);

  // What a browser's own bars leave of a small laptop. Late in a game, the list may scroll there.
  for (const { page } of players) {
    const usual = page.viewportSize();
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect.poll(() => below(page, '[data-part="players"]'), 'players cut off').toBeLessThanOrEqual(1);
    if (usual) await page.setViewportSize(usual);
  }

  for (;;) {
    const asked = await whoDecides(players);
    const isAmbush = await asked.actions.getByText('You are being attacked').isVisible();
    if (isAmbush) {
      await asked.button('Hide the list of choices').click();
      expect(await below(asked.page, '[data-part="log"]'), 'cut off in the battle').toBeLessThanOrEqual(1);
      await expect(asked.log).toBeHidden();
      await asked.button('All choices').click();
    }
    await change(players, () => choose(asked));
    if (!isAmbush) continue;
    for (const { log, page } of players) {
      if (!(await log.isVisible())) continue;
      await expect
        .poll(() => below(page, '[aria-labelledby="log-title"] ol'), 'the newest line of the log is in sight')
        .toBeLessThanOrEqual(1);
      if (await page.locator('[data-part="actions"]').getByRole('button').count()) continue;
      const { height = 0 } = (await log.boundingBox()) ?? {};
      expect(height, 'height of the log beside a battle').toBeGreaterThan(110);
    }
    return;
  }
});
