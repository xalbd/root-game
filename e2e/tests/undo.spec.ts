import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { change, startGame } from './play.ts';

const versionOf = (p: Person) => p.states.at(-1)?.version;

test('undo is free after recruiting, but after a draw everyone must agree', async ({ meet }) => {
  const { first, second, players } = await startGame(meet);
  const home = first.clearing('North-west');
  const cards = await first.cards();

  await change(players, () => first.button(/^Recruit/).click());
  await expect(home).toHaveAccessibleName(new RegExp(`${first.name}: 5 warriors`));
  await change(players, () => first.button('Undo').click());
  await expect(home).toHaveAccessibleName(new RegExp(`${first.name}: 4 warriors`));
  await expect(first.button('Undo')).toBeDisabled();

  await change(players, () => first.button('Draw a card').click());
  expect(await first.cards()).toHaveLength(4);
  await first.button('Ask to undo').click();
  await expect(first.page.getByRole('region', { name: 'Request to undo' })).toContainText(
    `Still to answer: ${second.name}`,
  );
  // Nothing is taken back until the other player agrees.
  expect(await first.cards()).toHaveLength(4);
  await expect(second.page.getByRole('region', { name: 'Request to undo' })).toContainText(
    `${first.name} asked to take back their last action`,
  );
  await change(players, () => second.button('Agree to undo').click());

  expect(await first.cards()).toEqual(cards);
  for (const p of players) {
    await expect(p.seat(first.name).getByTitle('Cards in hand')).toContainText('3');
    await expect(p.page.getByRole('region', { name: 'Request to undo' })).toHaveCount(0);
    await expect(p.log).toContainText(`${first.name} took back an action, and everyone agreed.`);
    // Recruit, undo, draw, undo. Versions never go back, so that an old message can't match.
    expect(versionOf(p)).toBe(4);
  }
  await expect(first.actions.getByRole('heading')).toHaveText('Choose an action (3 left)');
});
