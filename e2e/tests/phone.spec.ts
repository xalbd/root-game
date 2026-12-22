import { devices } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { change, startGame, untilActing } from './play.ts';

const { defaultBrowserType: _, ...phone } = devices['iPhone 13'];

test('on a phone the scores, the map and the question are on one screen', async ({ meet }) => {
  const { cats, birds, players } = await startGame((name) => meet(name, name === 'Ann' ? phone : {}));
  await untilActing(cats, players);
  const { page } = cats;
  const map = page.getByRole('region', { name: 'Map' });
  const tab = (name: string | RegExp) =>
    page.getByRole('navigation', { name: 'Below the map' }).getByRole('button', { name });
  const isInView = { ratio: 1 };

  await expect(cats.banner).toBeInViewport(isInView);
  await expect(page.getByRole('list', { name: 'Scores' })).toBeInViewport(isInView);
  await expect(map).toBeInViewport(isInView);
  await expect(cats.button(/^Recruit/)).toBeInViewport(isInView);
  const size = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
  expect(size[0]).toBe(size[1]);

  await tab(/^Cards/).tap();
  await expect(cats.hand).toBeInViewport(isInView);
  await expect(map).toBeInViewport(isInView);
  await tab('Players').tap();
  await expect(cats.seat('Bob')).toBeVisible();
  await tab('Room').tap();
  await expect(cats.button('Options')).toBeInViewport(isInView);
  // A second time makes room for the map.
  const before = (await map.boundingBox())?.height ?? 0;
  await tab('Room').tap();
  await expect.poll(async () => (await map.boundingBox())?.height ?? 0).toBeGreaterThan(before);

  await page.getByRole('button', { name: /^Bob, / }).tap();
  await expect(page.getByRole('heading', { name: 'Decree' }).last()).toBeInViewport();
  await cats.button('Close').tap();

  // Choosing on the map brings the question back.
  await cats.clearing('Rabbit 9').tap();
  await cats.actions.getByRole('button', { name: /^March from here/ }).tap();
  await change(players, () => cats.clearing('Fox 10').tap());
  await expect(birds.log).toContainText(/Ann moved 1 warrior from Rabbit 9 to Fox 10/);
});
