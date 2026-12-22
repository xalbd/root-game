import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { change, startGame, untilActing } from './play.ts';

for (const by of ['mouse', 'keyboard'] as const) {
  test(`the Marquise plays a turn on their board and the map, by ${by}`, async ({ meet }) => {
    const { cats, players } = await startGame(meet);
    await untilActing(cats, players);
    const { page } = cats;
    const board = page.getByRole('region', { name: 'Your board' });
    const button = (name: string | RegExp) => board.getByRole('button', { name, exact: true });
    const use = async (what: Locator) => {
      if (by === 'mouse') return what.click();
      await what.focus();
      await page.keyboard.press('Enter');
    };
    const logged = async (words: RegExp) => {
      for (const p of players) await expect(p.log).toContainText(words);
    };

    // What can't be done says why.
    const craft = button('Craft');
    if ((await craft.getAttribute('aria-disabled')) === 'true') {
      await craft.focus();
      await expect(board.getByRole('tooltip').filter({ visible: true })).toContainText(/Law 4\.1/);
    }

    // Pressed again, it is as if nothing had happened.
    const { choices } = cats;
    await use(button('March'));
    await expect(button('March')).toHaveAttribute('aria-pressed', 'true');
    await use(button('March'));
    await expect(button('March')).toHaveAttribute('aria-pressed', 'false');
    expect(cats.choices).toBe(choices);

    await use(button('March'));
    await expect(cats.banner).toContainText('from');
    await use(cats.clearing('Mouse 5'));
    await change(players, () => use(cats.clearing('Fox 6')));
    await logged(/Ann moved 1 warrior from Mouse 5 to Fox 6/);
    await change(players, () => use(button('End the March')));

    await change(players, () => use(button('Recruit')));
    await logged(/Ann .*recruit/i);

    const sawmill = button(/^Sawmill: costs 1 wood/);
    await use(sawmill);
    await expect(sawmill).toHaveAttribute('aria-pressed', 'true');
    const lit = page.locator('[data-dropping][data-drop^="clearing:"]').first();
    if (by === 'mouse') await change(players, () => use(lit));
    else await change(players, () => use(cats.clearing('Mouse 5')));
    await logged(/for building a sawmill/);
    await expect(button(/^Sawmill: costs 2 wood/)).toBeVisible();

    await change(players, () => use(button('End turn')));
    await expect(button('End turn')).toHaveAttribute('aria-disabled', 'true');
  });
}
