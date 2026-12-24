import { expect, test } from './fixtures.ts';
import { change, choose, startGameWithRiverfolk, whoDecides } from './play.ts';

test('a buyer takes a card out of the open hand, and what they paid becomes an action', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, birds, otters, players } = await startGameWithRiverfolk(meet);
  for (const p of players)
    for (const name of ['Ann', 'Bob', 'Rio']) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });

  // Until somebody else's turn begins with the services on offer.
  const isBuying = (p: typeof cats) =>
    p.page
      .getByRole('list', { name: /open to everyone/ })
      .getByRole('button', { name: /^Buy / })
      .first();
  let buyer = await whoDecides(players);
  for (let i = 0; i < 40 && !(buyer !== otters && (await isBuying(buyer).isVisible())); i++) {
    await change(players, () => choose(buyer));
    buyer = await whoDecides(players);
  }
  const hand = (await buyer.cards()).length;
  await change(players, () => isBuying(buyer).click());
  await expect(buyer.log).toContainText(/bought a hand card from Rio for 1/);
  await expect(birds.log).toContainText(/gave .* /);
  expect((await buyer.cards()).length).toBe(hand + 1);
  await expect(otters.page.getByRole('group', { name: 'Payments' }).first()).toContainText(
    `1 of ${buyer.name}`,
  );
});
