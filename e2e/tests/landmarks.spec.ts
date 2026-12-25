import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { change, openRoom, setUpSides, untilActing, whoDecides } from './play.ts';

test('at the Black Market, a card from the hand is swapped for one that nobody has seen', async ({
  meet,
}) => {
  test.setTimeout(150_000);
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties' };
  const { players } = await openRoom(meet, '/', factions, { landmark: 'Black Market' });
  const [cats, birds] = players as [Person, Person];

  // The last player places it. The keep will be there too.
  const last = await whoDecides(players);
  await change(players, () => last.clearing('Fox 1').click());
  for (const p of players) {
    await expect(p.map.getByRole('img', { name: /^Black Market in Fox 1/ })).toBeVisible();
    await expect(p.map.locator('[data-market]')).toHaveCount(3);
  }

  await setUpSides(cats, birds, players);
  await untilActing(cats, players);
  await cats.hand.locator('[data-grab^="card:"]').first().click();
  for (const slot of [0, 1, 2]) {
    await expect(cats.map.locator(`[data-market="${slot}"] [data-lit]`)).toBeVisible();
  }
  await change(players, () =>
    cats.map
      .getByRole('button', { name: /^Swap for this one/ })
      .nth(1)
      .click(),
  );
  await expect(cats.map.locator('[data-market="1"] title')).toHaveText(/^You left .+ here$/);
  await expect(birds.map.locator('[data-market="1"] title')).toHaveText('A card face down, left by Ann');
  await expect(cats.map.getByRole('button', { name: /^Swap for this one/ })).toHaveCount(0);
});
