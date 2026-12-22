import { expect, test } from './fixtures.ts';
import { change, choose, startGame, whoDecides } from './play.ts';

test('anyone can look back at the game as they saw it, while the others play on', async ({ meet }) => {
  const { cats, birds, players } = await startGame(meet);
  // Not in the middle of a battle that Ann has to answer, which takes the place of the log.
  for (let i = 0; i < 25 || !(await cats.log.isVisible()); i++) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  // Not the drawing, where pieces may still be moving.
  const places = (who = cats) =>
    who.map.getByRole('button').evaluateAll((all) => all.map((x) => x.getAttribute('aria-label')));
  const now = await places();
  const othersNow = await places(birds);
  const bar = cats.page.getByRole('region', { name: 'Looking back' });
  const slider = bar.getByRole('slider');
  await cats.log.getByRole('button', { name: 'Look back' }).click();
  await expect(bar).toBeVisible();
  await expect(cats.button('End turn')).toHaveCount(0);

  // The pieces on the map are those of the setup.
  await slider.fill('0');
  await expect(bar).toContainText('Setup');
  await expect(cats.clearing('Fox 1')).not.toHaveAccessibleName(/warrior/);
  await expect(birds.page.getByRole('region', { name: 'Looking back' })).toHaveCount(0);
  expect(await places(birds)).toEqual(othersNow);

  await cats.log.getByRole('button').first().click();
  await bar.getByRole('button', { name: 'Play' }).click();
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(2);
  await bar.getByRole('button', { name: 'Pause' }).click();
  await cats.page.keyboard.press('Escape');
  await expect(bar).toHaveCount(0);
  expect(await places()).toEqual(now);
  await change(players, async () => choose(await whoDecides(players)));
});
