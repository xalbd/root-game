import { expect, test } from './fixtures.ts';
import { change, startGameOfFour, untilActing } from './play.ts';

test('the Scoundrel burns down a clearing, and everybody sees that it is closed', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, birds, rebels, loner, players } = await startGameOfFour(meet, 'Scoundrel');
  const { page } = loner;
  const map = page.getByRole('group', { name: 'Map' });
  await change(players, () => map.getByRole('button', { name: /^Forest D\b/ }).click());
  await untilActing(loner, players, 'Stay here');
  await change(players, () => loner.clearing('Fox 6').click());
  await untilActing(loner, players);
  await page
    .locator('[data-board]')
    .getByRole('button', { name: /Scorch$/ })
    .click();
  await expect(loner.actions).toContainText('you cannot come back');
  await change(players, () =>
    loner.actions.getByRole('button', { name: /^Remove all enemy pieces/ }).click(),
  );
  for (const p of players) {
    await expect(p.clearing('Fox 6')).toHaveAccessibleName(/burned down/);
    await expect(p.log).toContainText(/Scorched Earth: (Eve|you) left the torch in Fox 6\./);
  }
  for (const p of [cats, birds, rebels]) await expect(p.clearing('Fox 6')).not.toHaveAccessibleName(/Ann: /);
});
