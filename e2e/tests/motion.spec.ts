import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { change, startGame, untilActing } from './play.ts';

/** Remembers every piece that is seen on its way, because each is gone again in a moment. */
const watchMotions = (page: Page) =>
  page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seenMotions: seen });
    document.addEventListener('animationend', (e) => {
      if (/^(move|arrive|leave)$/.test(e.animationName) && e.elapsedTime > 0.3) seen.push(e.animationName);
    });
  });
const motions = (page: Page) =>
  page.evaluate(() => (window as unknown as { seenMotions: string[] }).seenMotions);

test('others see pieces on their way, but not who asked for less motion', async ({ meet }) => {
  const { cats, birds, players } = await startGame(meet);
  await untilActing(cats, players);
  await expect(birds.page.locator('.motion-arrive')).toHaveCount(0);
  await cats.page.emulateMedia({ reducedMotion: 'reduce' });
  for (const p of players) await watchMotions(p.page);

  await change(players, () => cats.button(/^Recruit/).click());
  await expect.poll(() => motions(birds.page)).toEqual(['arrive']);
  await change(players, async () => {
    await cats.clearing('Mouse 5').click();
    await cats.clearing('Rabbit 9').click();
  });
  await expect.poll(() => motions(birds.page)).toEqual(['arrive', 'move']);
  expect(await motions(cats.page)).toEqual([]);
  // The picture underneath was right all along.
  await expect(birds.clearing('Rabbit 9')).toHaveAccessibleName(/Ann: 2 warriors/);
});
