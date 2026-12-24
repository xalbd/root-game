import { expect, test } from './fixtures.ts';
import { change, choose, startGameWithCult, untilActing } from './play.ts';

test('the Lizard Cult reveals a card, gets it back, and everyone sees the Lost Souls', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, birds, lizards, players } = await startGameWithCult(meet);
  for (const p of players) {
    await expect(p.log).toContainText('Rabbits are the Outcast now.');
    for (const name of ['Ann', 'Bob', 'Lia']) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });
  }

  await untilActing(lizards, players, 'Go to Evening');
  const hand = await lizards.cards();
  await change(players, () => choose(lizards));
  await expect(cats.log).toContainText(/Lia (revealed|discarded) /);
  const revealed = (await cats.log.textContent())?.includes('Lia revealed');
  await change(players, () => lizards.button('Go to Evening').click());
  if (revealed) {
    await expect(cats.log).toContainText(/Lia took back /);
    expect((await lizards.cards()).toSorted()).toEqual(hand.toSorted());
  }

  // Whatever anybody spends or discards from now on lies there until the Cult's next turn.
  const lostSouls = birds.page.getByRole('button', { name: /^Lost Souls [1-9]/ });
  for (let i = 0; i < 80 && !(await lostSouls.isVisible()); i++) {
    const next = (await Promise.all(players.map(async (p) => ((await p.mustDecide()) ? p : null)))).find(
      Boolean,
    );
    if (next) await change(players, () => choose(next));
  }
  await lostSouls.click();
  await expect(birds.page.getByRole('region', { name: 'Lost Souls' }).getByRole('img').first()).toBeVisible();
});
