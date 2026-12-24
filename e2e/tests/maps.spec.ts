import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { change, openRoom, untilActing } from './play.ts';

test('on the Mountain, a card opens a closed path for everybody', async ({ meet }) => {
  test.setTimeout(150_000);
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties' };
  const { players } = await openRoom(meet, '/', factions, { map: 'Mountain' });
  const [cats, birds] = players as [Person, Person];
  for (const p of players) await expect(p.map.locator('[data-closed-path]')).toHaveCount(6);
  await expect(birds.map.locator('[data-landmark=tower]')).toBeVisible();

  // The Marquise have warriors nearly everywhere, so also beside a closed path.
  await untilActing(cats, players);
  await cats.hand.locator('[data-grab^="card:"]').first().click();
  const sign = cats.map.getByRole('button', { name: /^Closed path between/ }).first();
  await expect(sign).toBeVisible();
  const before = await cats.score('Ann');
  // The Eyrie may have opened one, if they went first.
  const closed = await cats.map.locator('[data-closed-path]').count();
  await change(players, () => sign.click());
  for (const p of players) {
    await expect(p.map.locator('[data-closed-path]')).toHaveCount(closed - 1);
    await expect(p.log).toContainText(/(Ann|You) opened the path between/);
    expect(await p.score('Ann')).toBe(before + 1);
  }
});
