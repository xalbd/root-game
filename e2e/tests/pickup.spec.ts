import type { Locator } from '@playwright/test';
import type { RoomState } from '@root/protocol';
import { expect, test } from './fixtures.ts';
import { change, startGame, startGameOfFour, untilActing } from './play.ts';

test('a march, a building and a battle take only clicks on the table', async ({ meet }) => {
  const { cats, players } = await startGame(meet);
  await untilActing(cats, players);
  const { page } = cats;
  const held = page.locator('[data-held]');
  const tag = page.locator('[data-tag]');
  const warriorsIn = (clearing: string) =>
    page.locator(`[data-grab^="warrior:"][data-from="clearing:${clearing}"]`);
  const beside = page.locator('[data-destination]');
  /** Where nothing of a player's stands in the way. */
  const putIn = (clearing: string) => change(players, () => cats.clearing(clearing).click());
  const pickUp = async (what: Locator) => {
    await what.click();
    await expect(held).toHaveCount(1);
  };

  await test.step('clicked again, clicked elsewhere or with Escape they go back', async () => {
    const { choices } = cats;
    await pickUp(warriorsIn('c5'));
    await warriorsIn('c5').click();
    await expect(held).toHaveCount(0);
    await pickUp(warriorsIn('c5'));
    // A clearing where they can't go says why, and they stay in hand.
    await cats.clearing('Rabbit 12').click();
    await expect(cats.actions).toContainText('Law 4.2');
    await expect(held).toHaveCount(1);
    // The bare table.
    await page.mouse.click(150, 620);
    await expect(held).toHaveCount(0);
    await pickUp(warriorsIn('c5'));
    await page.keyboard.press('Escape');
    await expect(held).toHaveCount(0);
    await expect(cats.button('Cancel')).toHaveCount(0);
    expect(cats.choices).toBe(choices);
  });

  await test.step('march', async () => {
    await pickUp(warriorsIn('c5'));
    await cats.clearing('Fox 6').hover();
    await expect(beside).toContainText(/1 warrior from Mouse 5 .*to Fox 6/);
    await putIn('Fox 6');
    // Now there are two, and either number can go.
    await pickUp(warriorsIn('c6'));
    await expect(cats.actions).toContainText('Where to? Click an arrow.');
    await page.locator('[data-arrow][data-drop="clearing:c5"]').hover();
    await expect(beside).toContainText('How many go?');
    // The words change with the number, but no number may move away from the mouse.
    const places = () =>
      beside.locator('[data-amount]').evaluateAll((all) => all.map((n) => n.getBoundingClientRect().x));
    const before = await places();
    await beside.locator('[data-amount="1"]').hover();
    await expect(beside).toContainText('1 goes, 1 stays');
    expect(await places()).toEqual(before);
    await page.mouse.wheel(0, -100);
    await expect(beside).toContainText('All 2 go');
    expect(await places()).toEqual(before);
    // The numbers go first, and then what was picked up.
    await page.keyboard.press('Escape');
    await expect(beside).toHaveCount(0);
    await expect(held).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(held).toHaveCount(0);
    await expect(cats.button('Cancel')).toHaveCount(0);
    // Whoever rules neither end can't move (Law 4.2.1), and Bob may have had a turn already.
    const ruled = page.getByRole('button', { name: /^(Mouse 7|Fox 8|Mouse 11) .*Ann rules/ }).first();
    await pickUp(ruled.locator('[data-grab^="warrior:"]'));
    await putIn('Rabbit 12');
    for (const p of players)
      await expect(p.log).toContainText(/(Ann|You) moved 1 warrior from .* to Rabbit 12/);
  });

  await test.step('a warrior in the clearing is not in the way of a building', async () => {
    const { choices } = cats;
    await page.locator('[data-board]').getByRole('button', { name: 'Build', exact: true }).click();
    const site = page.locator('[data-legal][data-drop^="clearing:"]:has([data-grab^="warrior:"])').first();
    await site.locator('[data-grab^="warrior:"]').click();
    await expect(held).toHaveCount(0);
    await expect(cats.actions).toContainText(/Build in .*: which building/);
    expect(cats.choices).toBe(choices);
    await cats.button('Cancel').click();
  });

  await test.step('build', async () => {
    await pickUp(page.locator('[data-grab^="piece:building:sawmill:"]').first());
    const lit = page.locator('[data-dropping][data-drop^="clearing:"]').first();
    await lit.hover();
    await expect(tag).toContainText(/sawmill/i);
    await change(players, () => lit.click());
    for (const p of players) await expect(p.log).toContainText(/for building a sawmill/);
  });

  await test.step('battle, which asks first because dice decide it', async () => {
    const item = page.locator('.map-item').first();
    await item.locator('rect').first().hover();
    await expect(item.locator('.map-item-large')).toBeVisible();
    await pickUp(warriorsIn('c12'));
    const { choices } = cats;
    await expect(cats.actions).toContainText(/an enemy to battle\./);
    const enemy = page.locator('[data-dropping][data-drop^="clearing:c12/"]').first();
    await expect(page.locator('[data-can-fight]').first()).toBeVisible();
    await enemy.click();
    const question = page.getByRole('region', { name: 'Your choice, here' });
    await expect(question).toContainText(/You deal (0 to 1 hit|1 to 2 hits)/);
    await expect(question).toContainText(/Bob deals (0 to )?\d hits?/);
    // Beside the clearing, so that who stands there can still be seen.
    const asks = await question.boundingBox();
    const mine = await warriorsIn('c12').boundingBox();
    expect(mine?.x).toBeGreaterThan((asks?.x ?? 0) + (asks?.width ?? 0));
    // Nor does an item below the mouse enlarge behind it.
    await item.locator('rect').first().hover();
    await expect(item.locator('.map-item-large')).toBeHidden();
    // Nothing else can be begun while this is open, and it stays where it is.
    await warriorsIn('c12').click();
    await expect(held).toHaveCount(0);
    await expect(cats.actions).toContainText('Rabbit 12 (bottom right) is chosen already.');
    expect(await question.boundingBox()).toEqual(asks);
    expect(cats.choices).toBe(choices);
    await change(players, () => question.getByRole('button', { name: /^Battle/ }).click());
    for (const p of players)
      await expect(p.logInBattle).toContainText(/(Ann attacked (Bob|you)|You attacked Bob) in/);
  });
});

test('whoever stands right beside another army can be picked up, and it stays together', async ({ meet }) => {
  const { loner } = await startGameOfFour(meet);
  const { page } = loner;
  await page.routeWebSocket(/./, (socket) => {
    socket.connectToServer().onMessage((text) => {
      if (text === 'pong') return socket.send(text);
      const message = JSON.parse(String(text)) as RoomState;
      const { view } = message;
      const clearing = view?.clearings.find((c) => c.id === 'c7');
      const eve = view?.seats.find((s) => s.faction === 'vagabond');
      if (view && clearing && eve) {
        // Second in the row, so that the first army has no room beside its first figure.
        const [first, ...others] = view.seats.filter((s) => s !== eve);
        if (first) {
          view.seats = [first, eve, ...others];
          view.pawns[eve.seat] = { at: 'clearing', clearing: 'c7' };
          clearing.warriors = { [first.seat]: 2 };
        }
      }
      socket.send(JSON.stringify(message));
    });
  });
  await page.reload();
  await expect(loner.clearing('Mouse 7')).toHaveAccessibleName(/their pawn/);
  // Every figure is on top where it stands.
  const covered = await loner.clearing('Mouse 7').evaluate(
    (clearing) =>
      [...clearing.querySelectorAll('ellipse')].filter((shadow) => {
        const { x, y, width } = shadow.getBoundingClientRect();
        const owner = shadow.closest('[data-drop*="/"]');
        return !owner?.contains(document.elementFromPoint(x + width / 2, y - 8));
      }).length,
  );
  expect(covered).toBe(0);
  // The army is one crowd with one shadow, and never on both sides of the pawn.
  await expect(loner.clearing('Mouse 7').locator('ellipse')).toHaveCount(2);
});
