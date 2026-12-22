import { expect, test } from './fixtures.ts';
import { change, choose, startGame, watch, whoDecides } from './play.ts';
import { expectSecretsKept } from './secrets.ts';

test('a spectator sees the board but no hands, and nobody is sent a hidden card', async ({
  meet,
  people,
}) => {
  const { link, birds, players } = await startGame(meet);
  const cat = await meet('Cat');
  await watch(cat, link);
  const everyone = [...players, cat];

  await expect(cat.hand).toHaveCount(0);
  await expect(cat.actions).toContainText('You are watching this game.');
  await expect(cat.button(/^Undo|Ask to undo/)).toHaveCount(0);
  await expect(cat.clearing('Fox 1')).toHaveAccessibleName(/Ann: \d warrior/);

  for (let i = 0; i < 30; i++) {
    const player = await whoDecides(players);
    await change(everyone, () => choose(player));
  }
  // Only whoever drew is told what they drew. The 30 choices can end in the middle of a battle.
  for (const p of [birds, cat]) await expect(p.logInBattle).toContainText(/Ann drew (a card|\d cards)\./);
  await expect(cat.logInBattle).not.toContainText('Only you see which.');
  const inHand = await Promise.all(players.map(async (p) => (await p.cards()).length));
  for (const [i, player] of players.entries()) {
    await expect(cat.seat(player.name).getByTitle('Cards in hand')).toContainText(String(inHand[i]));
  }

  // Everything that happened is sent again to a tab that has just opened.
  for (const person of [birds, cat]) await person.closeTab();
  await birds.open(link);
  await watch(cat, link);
  await expect(birds.hand.getByRole('heading')).toHaveText(`Your hand (${inHand[1]})`);

  expect(expectSecretsKept(people)).toBeGreaterThan(100);
});
