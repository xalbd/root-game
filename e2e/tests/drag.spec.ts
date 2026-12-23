import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { change, choose, startGame, untilActing, whoDecides } from './play.ts';

async function pickUp(page: Page, what: Locator) {
  await what.hover();
  await page.mouse.down();
}
/** In steps, as a hand would. */
async function carryTo(page: Page, where: Locator) {
  const box = await where.boundingBox();
  if (!box) throw new Error('nowhere to go');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
}
const warriorsIn = (page: Page, clearing: string) =>
  page.locator(`[data-grab^="warrior:"][data-from="clearing:${clearing}"]`);

test('warriors and cards can be dragged, and nobody else sees what is being held', async ({ meet }) => {
  const { cats, birds, players } = await startGame(meet);
  await untilActing(cats, players);
  const { page } = cats;
  const held = page.locator('[data-held]');
  const lit = page.locator('[data-dropping]');
  const before = birds.received.length;

  await test.step('what is let go in the wrong place goes back', async () => {
    await pickUp(page, warriorsIn(page, 'c5'));
    await carryTo(page, cats.clearing('Rabbit 12'));
    await expect(held).toBeVisible();
    await expect(lit).not.toHaveCount(0);
    await page.mouse.up();
    await expect(held).toHaveCount(0);
    await expect(lit).toHaveCount(0);
    await pickUp(page, warriorsIn(page, 'c5'));
    await carryTo(page, cats.clearing('Fox 6'));
    await page.keyboard.press('Escape');
    await expect(held).toHaveCount(0);
    await page.mouse.up();
    expect(cats.choices).toBe(4);
    await expect(cats.button('Cancel')).toHaveCount(0);
  });

  // One warrior, so nobody asks how many.
  await change(players, async () => {
    await pickUp(page, warriorsIn(page, 'c5'));
    await carryTo(page, cats.clearing('Fox 6'));
    expect(birds.received.slice(before).filter((text) => text !== 'pong')).toEqual([]);
    await page.mouse.up();
  });
  for (const p of players)
    await expect(p.log).toContainText(/(Ann|You) moved 1 warrior from Mouse 5 .*to Fox 6/);

  // Their hand can be dragged once they are asked for the Decree.
  const decree = birds.actions.getByRole('heading', { name: /card to the Decree/ });
  for (;;) {
    const next = await whoDecides(players);
    if (next === birds && (await decree.isVisible())) break;
    await change(players, () => choose(next));
  }
  const [card] = await birds.cards();
  await change(players, async () => {
    await pickUp(birds.page, birds.hand.getByRole('listitem').first());
    await carryTo(birds.page, birds.page.locator('[data-drop^="pile:recruit:"]'));
    await birds.page.mouse.up();
  });
  const name = card?.replace(/ \(.*/, '') ?? '';
  // Whoever is asked the next question may have no room for the log.
  for (const p of players.filter((p) => p !== birds))
    await expect(p.log.getByRole('listitem').filter({ hasText: name }).last()).toContainText(/Recruit/);
});
