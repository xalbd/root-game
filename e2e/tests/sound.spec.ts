import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { change, startGame, untilActing } from './play.ts';

/** Counts what is played, because a test can't hear it. */
const listen = (page: Page) =>
  page.evaluate(() => {
    const counted = { played: 0 };
    Object.assign(window, { counted });
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...when) {
      counted.played++;
      start.apply(this, when);
    };
  });
const played = (page: Page) =>
  page.evaluate(() => (window as unknown as { counted: { played: number } }).counted.played);

test('a move is heard by everyone at the table, but not with the sound turned off', async ({ meet }) => {
  const { cats, birds, players } = await startGame(meet);
  await untilActing(cats, players);
  for (const { page } of players) await listen(page);

  await birds.button('Sound').click();
  await expect(birds.button('Sound')).toHaveAttribute('aria-pressed', 'false');
  await change(players, () => cats.button(/^Recruit/).click());
  await expect.poll(() => played(cats.page)).toBeGreaterThan(0);
  expect(await played(birds.page)).toBe(0);

  // It is remembered, and can be turned on again in the options too.
  await birds.page.reload();
  await expect(birds.button('Sound')).toHaveAttribute('aria-pressed', 'false');
  await birds.button('Options').click();
  await birds.button('Turn sound on').click();
  await listen(birds.page);
  await expect
    .poll(async () => {
      await birds.button('Try it').click();
      return played(birds.page);
    })
    .toBeGreaterThan(0);
});
