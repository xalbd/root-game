import { expect, test } from './fixtures.ts';
import { change, startGame } from './play.ts';

test('after each choice the keyboard focus is on the next question', async ({ meet }) => {
  const { first, second, players } = await startGame(meet);
  const title = first.actions.getByRole('heading');

  await first.button(/^Recruit/).focus();
  await change(players, () => first.page.keyboard.press('Enter'));
  await expect(title).toHaveText('Choose an action (2 left)');
  await expect(title).toBeFocused();

  /** Takes the first button of each question, up to the one that completes the choice. */
  async function moveOne(questions: string[], then: string) {
    for (const question of questions) {
      await first.page.keyboard.press('Tab');
      await first.page.keyboard.press('Enter');
      await expect(title).toHaveText(question);
      await expect(title).toBeFocused();
    }
    await first.button(/^Move 1 warrior from/).focus();
    await change(players, () => first.page.keyboard.press('Enter'));
    await expect(title).toHaveText(then);
    await expect(title).toBeFocused();
  }
  // At first there is only one clearing to move from. After one move there are two.
  const questions = ['Move to which clearing?', 'Move how many?'];
  await moveOne(questions, 'Choose an action (1 left)');
  await moveOne(['Move from which clearing?', ...questions], 'No actions left. End your turn.');

  await first.button('End turn').focus();
  await change(players, () => first.page.keyboard.press('Enter'));
  await expect(first.actions.getByText('Nothing for you to do right now.')).toBeFocused();
  // The other player's focus was never in the panel, so it stays where it was.
  await expect(second.banner).toContainText('Your turn');
  await expect(second.page.locator('body')).toBeFocused();
});
