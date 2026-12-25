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
  // What the services are good for takes many lines. The way out below them stays in sight, also in a low window.
  const usual = buyer.page.viewportSize() ?? { width: 1440, height: 900 };
  await buyer.page.setViewportSize({ width: 1280, height: 660 });
  const isListed = await buyer.button('Hide the list of choices').isVisible();
  if (isListed) await buyer.button('Hide the list of choices').click();
  await expect(buyer.actions.getByRole('button', { name: /^Go on/ })).toBeInViewport({ ratio: 1 });
  if (isListed) await buyer.button('All choices').click();
  await buyer.page.setViewportSize(usual);
  const hand = (await buyer.cards()).length;
  await change(players, () => isBuying(buyer).click());
  await expect(buyer.log).toContainText(/bought a hand card from Rio for 1/);
  await expect(birds.log).toContainText(/gave .* /);
  expect((await buyer.cards()).length).toBe(hand + 1);
  await expect(otters.page.getByRole('group', { name: 'Payments' }).first()).toContainText(
    `1 of ${buyer.name}`,
  );
});
