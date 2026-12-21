import { expect, test } from './fixtures.ts';
import { change, startGame, watch } from './play.ts';
import { expectSecretsKept } from './secrets.ts';

test('a spectator sees the board but no hands, and nobody is sent a hidden card', async ({
  meet,
  people,
}) => {
  const { link, first, second, players } = await startGame(meet);
  const cat = await meet('Cat');
  await watch(cat, link);
  const everyone = [...players, cat];

  await expect(cat.hand).toHaveCount(0);
  await expect(cat.actions).toHaveText('You are watching this game.');
  await expect(cat.button(/^Undo|Ask to undo/)).toHaveCount(0);
  await expect(cat.clearing('North-west')).toHaveAccessibleName(new RegExp(`${first.name}: 4 warriors`));

  for (const player of [first, second]) {
    for (let i = 0; i < 3; i++) await change(everyone, () => player.button('Draw a card').click());
    await change(everyone, () => player.button('End turn').click());
  }
  await expect(cat.log).toContainText(`${first.name} drew a card.`);
  await expect(second.log).toContainText(`${first.name} drew a card.`);
  await expect(first.log).toContainText('Only you see which.');
  for (const player of players) {
    await expect(cat.seat(player.name).getByTitle('Cards in hand')).toContainText('6');
  }

  // Everything that happened is sent again to a tab that has just opened.
  for (const person of [second, cat]) await person.closeTab();
  await second.open(link);
  await watch(cat, link);
  await expect(second.hand.getByRole('heading')).toHaveText('Your hand (6)');

  expect(expectSecretsKept(people)).toBeGreaterThan(100);
});
