import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { attack, change, choose, openGame, startGame, startGameOfFour, untilActing } from './play.ts';

/** How far this part of the page can be scrolled further down. */
const below = ({ page }: Person, selector: string) =>
  page.locator(selector).evaluate((x) => x.scrollHeight - x.clientHeight - x.scrollTop);

test('everyone is in sight on a laptop', async ({ meet }) => {
  const { players } = await startGameOfFour(meet);
  // What a browser's own bars leave of a small laptop. Late in a game, the list may scroll there.
  for (const player of players) {
    await player.page.setViewportSize({ width: 1280, height: 720 });
    await expect.poll(() => below(player, '[data-part="players"]'), 'players cut off').toBeLessThanOrEqual(1);
  }
});

test('against one opponent, their board says what they can do', async ({ meet }) => {
  const { cats, birds } = await openGame(meet);
  const { page } = cats;
  await page.setViewportSize({ width: 1440, height: 900 });
  const board = page.locator('[data-part="players"]');
  await expect(board.getByText('Lords of the Forest:')).toBeVisible();
  expect(await below(cats, '[data-part="players"]'), 'nothing cut off').toBeLessThanOrEqual(1);
  await expect(birds.page.locator('[data-part="players"]').getByText('Field Hospitals:')).toBeVisible();
});

test('a click expands a board beside the map, and the others stay in sight', async ({ meet }) => {
  const { cats } = await startGameOfFour(meet);
  await cats.page.setViewportSize({ width: 1280, height: 720 });
  const list = cats.page.locator('[data-part="players"]');
  // One after the other, because each makes room for the next.
  for (const name of ['Bob', 'Eve', 'Dot']) {
    await cats.seat(name).getByTitle('Cards in hand').click();
    await expect(list.locator('[data-expanded]')).toHaveCount(1);
    await expect(cats.seat(name).getByRole('list', { name: 'Points' })).toBeVisible();
    await expect(cats.seat(name).getByRole('button', { name: 'Show the whole board' })).toBeInViewport({
      ratio: 1,
    });
    for (const other of ['Bob', 'Dot', 'Eve'])
      await expect(cats.seat(other).getByTitle('Clearings ruled')).toBeVisible();
    expect(await below(cats, '[data-part="players"]'), `cut off beside ${name}`).toBeLessThanOrEqual(1);
  }
  await cats.page.keyboard.press('Escape');
  await expect(list.locator('[data-expanded]')).toHaveCount(0);
});

test('the log comes back when the window does', async ({ meet }) => {
  const { cats } = await openGame(meet);
  await cats.page.setViewportSize({ width: 1440, height: 900 });
  await cats.button('Show the log').click();
  await expect(cats.log).toBeVisible();
  // Here the items lie beside the map, not on it.
  await cats.page.setViewportSize({ width: 1100, height: 1000 });
  await expect(cats.page.getByRole('list', { name: 'Items left to craft' }).first()).toBeVisible();
  await cats.page.setViewportSize({ width: 1440, height: 900 });
  await expect(cats.log).toBeVisible();
});

test('in a battle, everything beside the map is in sight', async ({ meet }) => {
  const { cats, birds, players } = await startGame(meet);
  // The Eyrie are asked about an ambush only while they hold a card.
  for (;;) {
    await untilActing(cats, players);
    await attack(cats, birds, players);
    if (await birds.actions.getByText('You are being attacked').isVisible()) break;
    while (await cats.mustDecide()) await change(players, () => choose(cats));
  }
  await birds.button('Hide the list of choices').click();
  const usual = birds.page.viewportSize() ?? { width: 1440, height: 900 };
  await birds.page.setViewportSize({ width: 1440, height: 1000 });
  await expect(birds.log, 'its last lines have room').toBeVisible();
  expect(await below(birds, '[data-part="log"]'), 'cut off in the battle').toBeLessThanOrEqual(1);
  await birds.page.setViewportSize({ width: 1280, height: 720 });
  for (const part of ['[data-part="log"]', '[data-part="actions"]'])
    await expect.poll(() => below(birds, part), `${part} cut off on a laptop`).toBeLessThanOrEqual(1);
  await expect(birds.log, 'makes way for the question').toBeHidden();
  await birds.page.setViewportSize(usual);
  await birds.button('All choices').click();
  await change(players, () => choose(birds));

  for (const player of players) {
    const { log, page } = player;
    if (!(await log.isVisible())) continue;
    await expect
      .poll(() => below(player, '[aria-labelledby="log-title"] ol'), 'the newest line of the log is in sight')
      .toBeLessThanOrEqual(1);
    if (await page.locator('[data-part="actions"]').getByRole('button').count()) continue;
    const { height = 0 } = (await log.boundingBox()) ?? {};
    expect(height, 'height of the log beside a battle').toBeGreaterThan(110);
  }
});
