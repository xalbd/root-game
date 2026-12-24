import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { change, openRoom, setUpSides, whoDecides } from './play.ts';

test('hirelings are dealt, set up by the last player, and seen by everyone', async ({ meet }) => {
  test.setTimeout(150_000);
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties' };
  const cards = ['Riverfolk Flotilla', 'Corvid Spies', 'Popular Band'];
  const { players } = await openRoom(meet, '/', factions, { hirelings: cards });
  const [cats, birds] = players as [Person, Person];
  const panel = ({ page }: Person) => page.getByRole('region', { name: 'Hirelings' });
  for (const p of players)
    for (const name of cards) await expect(panel(p).getByRole('button', { name })).toContainText('For hire');

  // Whoever sets one up is asked where, one after the other.
  for (let n = 0; n < 10; n++) {
    const next = await whoDecides(players);
    if (!/hireling|Flotilla|Spy|Band/i.test(await next.banner.innerText())) break;
    await change(players, () => next.map.locator('[data-legal]').first().click());
  }
  await setUpSides(cats, birds, players);
  for (const p of players)
    for (const name of cards)
      await expect(p.map.getByRole('button', { name: new RegExp(`${name}: `) }).first()).toBeVisible();

  // The card can be read by anyone.
  await panel(birds).getByRole('button', { name: 'Riverfolk Flotilla' }).click();
  await expect(birds.page.getByRole('heading', { name: 'Riverfolk Flotilla' })).toBeVisible();
});
