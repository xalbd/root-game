import { expect, test } from './fixtures.ts';
import { change, choose, startGameWithDuchy, untilActing, whoDecides } from './play.ts';

test('the Duchy march out of the Burrow and sway a minister', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, birds, moles, players } = await startGameWithDuchy(meet);
  for (const p of players) {
    for (const name of ['Ann', 'Bob', 'Mo']) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });
    // Its unseen ring for the keyboard reaches over the edge of the map.
    await expect(p.clearing('The Burrow.')).toBeInViewport({ ratio: 0.85 });
  }

  // From the Burrow, a click on it and one on the clearing with the tunnel.
  await untilActing(moles, players, 'Go on to your ministers');
  await expect(birds.clearing('The Burrow.')).toHaveAccessibleName(/Mo: 1 warrior/);
  await change(players, async () => {
    await moles.clearing('The Burrow.').click();
    await moles.clearing('Rabbit 9').click();
  });
  await expect(cats.log).toContainText(/Mo moved 1 warrior from the Burrow to/);
  await expect(birds.clearing('The Burrow.')).toHaveAccessibleName(/Mo: no warriors/);

  const swayed = moles.log.getByText(/You swayed the /).first();
  for (let i = 0; i < 60 && !(await swayed.isVisible()); i++) {
    const next = await whoDecides(players);
    // Nothing else, so that their cards are left for swaying.
    const goOn = moles.button('Go on to your ministers');
    await change(players, async () => {
      if (next === moles && (await goOn.isVisible())) await goOn.click();
      else await choose(next);
    });
  }
  await expect(swayed).toBeVisible();
  await expect(birds.log).toContainText(/Mo swayed the /);
});
