import { devices } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { startGame, untilActing } from './play.ts';

const { defaultBrowserType: _, ...phone } = devices['iPhone 13'];

test('pointing at a piece on the map says what it does', async ({ meet }) => {
  const { cats, birds, players } = await startGame(meet);
  await untilActing(cats, players);
  for (const player of [cats, birds]) {
    const { page, map } = player;
    const note = page.locator('[data-about-piece]');
    await map.locator('[data-about^="piece:building:sawmill:"]').first().hover();
    await expect(note).toContainText(player === cats ? 'Yours' : 'Ann (Marquise de Cat)');
    await expect(note).toContainText(/Makes 1 wood here.*Law 6\.4/);
    await expect(note).toBeInViewport({ ratio: 1 });
    await map.locator('[data-about^="piece:building:roost:"]').first().hover();
    await expect(note).toContainText('Roost');
    await map.locator('[data-about^="ruin:"]').first().hover();
    await expect(note).toContainText('Nothing can be built on it');
    await page.keyboard.press('Escape');
    await expect(note).toHaveCount(0);
  }
});

test('on a phone a tap on a piece says what it does', async ({ meet }) => {
  const { birds } = await startGame((name) => meet(name, name === 'Bob' ? phone : {}));
  const { page, map } = birds;
  const note = page.locator('[data-about-piece]');
  // Forced, because the clearing around it can't be chosen now.
  const keep = map.locator('[data-about^="piece:token:keep:"]');
  await keep.tap({ force: true });
  await expect(note).toContainText('Only the Marquise can place pieces in this clearing');
  await expect(note).toBeInViewport({ ratio: 1 });
  await keep.tap({ force: true });
  await expect(note).toHaveCount(0);
});

test('on a phone in your turn, a finger that stays on a piece reads about it and chooses nothing', async ({
  meet,
}) => {
  const { cats, players } = await startGame((name) => meet(name, name === 'Ann' ? phone : {}));
  await untilActing(cats, players);
  const { page, map } = cats;
  const note = page.locator('[data-about-piece]');
  const place = await map.locator('[data-about^="piece:building:sawmill:"]').first().boundingBox();
  if (!place) throw new Error('no sawmill');
  const at = { x: place.x + place.width / 2, y: place.y + place.height / 2 };
  const touch = await page.context().newCDPSession(page);
  const asked = await cats.actions.innerText();
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
  await expect(note).toContainText('Makes 1 wood here');
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(note).toBeInViewport({ ratio: 1 });
  expect(await cats.actions.innerText()).toBe(asked);
  // A tap still chooses the clearing.
  await page.touchscreen.tap(at.x, at.y);
  await expect(note).toHaveCount(0);
  await expect(cats.actions).toContainText('what do you want to do');
});
