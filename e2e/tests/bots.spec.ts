import { expect, test } from './fixtures.ts';
import { change, choose, createRoom } from './play.ts';

test('one click seats somebody at a table of bots', async ({ meet }) => {
  const ann = await meet('Ann');
  await ann.open('/');
  await ann.button('Play against bots').click();
  await expect(ann.page.getByRole('heading', { name: 'Players (4 of 6)' })).toBeVisible();
  await ann.button('Swap factions with Bot Hazel').click();
  await expect(ann.button('Give up Eyrie Dynasties')).toBeEnabled();
  await ann.button('Start the game').click();
  await expect(ann.banner).toBeVisible();
  await expect.poll(() => ann.mustDecide(), { timeout: 90_000 }).toBe(true);
});

test('one person plays against bots, who move by themselves until it is their turn', async ({ meet }) => {
  const ann = await meet('Ann');
  await createRoom(ann);
  await ann.join();
  await ann.button('Play Woodland Alliance').click();
  await ann.button('Add a bot as Marquise de Cat').click();
  await ann.button('Add a bot as Eyrie Dynasties').click();
  await ann.button('Remove Bot Clover').click();
  await ann.button('Add a bot as Vagabond').click();
  await expect(ann.page.getByText('Bot Clover plays this')).toBeVisible();
  // Law 18.2.1.
  const knaves = ann.page.getByRole('listitem').filter({ hasText: 'Knaves of the Deepwood' });
  await expect(knaves).toContainText('Not in the same game as the Vagabond.');
  await expect(knaves.getByRole('button')).toHaveCount(0);
  await ann.button('Start the game').click();
  await expect(ann.banner).toContainText('Waiting on Bot');
  await expect.poll(() => ann.mustDecide(), { timeout: 90_000 }).toBe(true);
  await expect(ann.page.getByText('Away', { exact: true })).toHaveCount(0);
  await change([ann], () => choose(ann));
});

test('six play at one table, but at most four of them start in corners', async ({ meet }) => {
  const ann = await meet('Ann');
  await ann.open('/');
  await ann.button('Play against bots').click();
  for (const faction of ['Lizard Cult', 'Underground Duchy'])
    await ann.button(`Add a bot as ${faction}`).click();
  await ann.button('Remove Bot Moss').click(); // the Vagabond
  await ann.button('Add a bot as Keepers in Iron').click();
  await expect(ann.page.getByRole('heading', { name: 'Players (6 of 6)' })).toBeVisible();
  await expect(ann.page.getByRole('status').filter({ hasText: 'start in a corner' })).toContainText('5 of');
  await expect(ann.button('Start the game')).toBeDisabled();
  await ann.button('Remove Bot Moss').click();
  await ann.button('Add a bot as Corvid Conspiracy').click();
  await ann.button('Start the game').click();
  await expect(ann.banner).toBeVisible();
  await expect.poll(() => ann.mustDecide(), { timeout: 90_000 }).toBe(true);
  const others = ann.page.getByRole('list', { name: 'The other players' });
  await expect(others.locator(':scope > li')).toHaveCount(5);
  // All of them fit, without scrolling.
  await expect.poll(() => others.evaluate((x) => x.scrollHeight - x.clientHeight)).toBe(0);
});
