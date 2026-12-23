import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { change, choose, startGame, watch, whoDecides } from './play.ts';
import { expectSecretsKept } from './secrets.ts';

/** Simulated games with this policy took 121 choices on average, and never more than 367 in 300. */
const MAX_CHOICES = 700;

test('a whole game, with the same scores and result for everyone', async ({ meet, people }) => {
  test.setTimeout(400_000);
  const { link, cats, birds, players } = await startGame(meet);
  const cat = await meet('Cat');
  await watch(cat, link);
  const everyone = [cats, birds, cat];
  const scoresFor = async (p: Person) => ({ Ann: await p.score('Ann'), Bob: await p.score('Bob') });
  const over = cats.page.getByRole('heading', { name: / won( the game)?$/, level: 3 });

  for (let i = 0; !(await over.isVisible()); i++) {
    expect(i, 'choices made').toBeLessThan(MAX_CHOICES);
    const player = await whoDecides(players);
    await change(everyone, () => choose(player));
    await expect(async () => {
      const [scores, ...others] = await Promise.all(everyone.map(scoresFor));
      for (const other of others) expect(other).toEqual(scores);
    }).toPass();
    if (cats.states.at(-1)?.status === 'finished') await expect(over).toBeVisible();
  }

  const { Ann, Bob } = await scoresFor(cats);
  expect(Math.max(Ann, Bob)).toBeGreaterThanOrEqual(30);
  const winner = Ann >= 30 ? cats : birds;
  const result = await cats.actions.getByRole('listitem').allInnerTexts();
  expect(result[0]).toContain(`${winner.name}: ${Math.max(Ann, Bob)}`);
  for (const p of everyone) {
    expect(await p.actions.getByRole('listitem').allInnerTexts()).toEqual(result);
    const title = p === winner ? 'You win!' : `${winner.name} won`;
    await expect(p.banner.getByRole('heading')).toHaveText(title);
    await expect(p.button('End turn')).toHaveCount(0);
  }
  expect(expectSecretsKept(people)).toBeGreaterThan(100);

  // Everybody goes on to the same new room, with the names they had.
  await birds.button('Play again').click();
  await expect(birds.page).not.toHaveURL(link);
  await expect(cats.actions).toContainText('Bob has opened a room for another game.');
  await cats.button('Join next game').click();
  await cat.button('Go to the next game').click();
  for (const p of [cats, birds, cat]) {
    await expect(p.page).toHaveURL(birds.page.url());
    await expect(p.page.getByRole('heading', { name: 'Players (2 of 4)' })).toBeVisible();
  }
  await expect(cat.button('Join')).toBeVisible();
});
