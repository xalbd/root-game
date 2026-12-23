import { expect, test } from './fixtures.ts';
import { change, startGame, untilActing } from './play.ts';

test('after each choice the keyboard focus is on the next question', async ({ meet }) => {
  const { cats, birds, players } = await startGame(meet);
  await untilActing(cats, players);
  const title = cats.actions.getByRole('heading');
  const press = async (name: string | RegExp) => {
    await cats.actions.getByRole('button', { name }).first().focus();
    await cats.page.keyboard.press('Enter');
  };

  await change(players, () => press(/^Recruit/));
  await expect(title).toContainText('2 left');
  await expect(title).toBeFocused();

  await press(/^March$/);
  await expect(title).toHaveText('March from which clearing?');
  await expect(title).toBeFocused();
  await cats.page.keyboard.press('Tab');
  await cats.page.keyboard.press('Tab');
  await cats.page.keyboard.press('Enter');
  await expect(title).toHaveText(/^March from .* to which clearing\?$/);
  await expect(title).toBeFocused();
  await cats.page.keyboard.press('Escape');
  await expect(title).toContainText('2 left');
  await expect(title).toBeFocused();

  await press('End turn');
  await expect(cats.actions).toContainText('You have 2 actions left.');
  await expect(title).toBeFocused();
  await change(players, () => press('End turn'));
  await expect(cats.actions.locator('p', { hasText: 'Nothing for you to do right now.' })).toBeFocused();
  // The other player's focus was never in the panel, so it stays where it was.
  await expect(birds.banner).toContainText('Your turn');
});
