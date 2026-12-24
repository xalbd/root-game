import { expect, test } from './fixtures.ts';
import { createRoom } from './play.ts';

test('friends join by link, someone who joined twice is removed, and with factions the game starts', async ({
  meet,
}) => {
  const ann = await meet('Ann');
  const link = await createRoom(ann);
  await ann.join();
  await expect(ann.button('Start the game')).toBeDisabled();

  const bob = await meet('Bob');
  await bob.open(link);
  await expect(bob.page.getByRole('heading', { name: 'Players (1 of 6)' })).toBeVisible();
  await expect(bob.page.getByRole('heading', { name: 'Join this game' })).toBeVisible();
  await expect(bob.button('Start the game')).toHaveCount(0);
  await expect(ann.page.getByRole('heading', { name: 'Players (1 of 6)' })).toBeVisible();
  const dot = await meet('Dot');
  await dot.open(link);
  await dot.join();
  const eve = await meet('Eve');
  await eve.open(link);
  await eve.join();
  // Bob joins on his phone first, and then sits down at his computer.
  const phone = await meet('Bobby');
  await phone.open(link);
  await phone.join();
  for (const bot of ['Lizard Cult', 'Corvid Conspiracy']) await ann.button(`Add a bot as ${bot}`).click();
  await expect(ann.page.getByRole('heading', { name: 'Players (6 of 6)' })).toBeVisible();
  await expect(bob.page.getByRole('heading', { name: 'All seats are taken' })).toBeVisible();
  await expect(ann.button('Remove Bobby')).toHaveCount(0);
  await phone.closeTab();
  await ann.button('Remove Bobby').click();
  for (const p of [ann, bob]) {
    await expect(p.page.getByRole('heading', { name: 'Players (5 of 6)' })).toBeVisible();
    await expect(p.page.getByText('Bobby')).toHaveCount(0);
  }
  await bob.join();
  await phone.open(link);
  await expect(phone.page.getByRole('alert')).toContainText("personal link doesn't work");
  await expect(phone.page.getByRole('heading', { name: 'All seats are taken' })).toBeVisible();

  for (const bot of ['Hazel', 'Clover']) await ann.button(`Remove Bot ${bot}`).click();
  // Each faction can be chosen once, and nobody can start before everyone has one.
  await ann.button('Play Eyrie Dynasties').click();
  await expect(bob.button('Play Eyrie Dynasties')).toHaveCount(0);
  await dot.button('Play Woodland Alliance').click();
  await expect(ann.page.getByText('Waiting for Eve and Bob to choose a faction.')).toBeVisible();
  await expect(ann.button('Start the game')).toBeDisabled();
  await ann.button('Play Marquise de Cat').click();
  await eve.button('Play Vagabond').click();
  await bob.button('Play Eyrie Dynasties').click();
  await expect(ann.button('Start the game')).toBeEnabled();
  await expect(ann.page.getByText(/may not meet often enough/)).toHaveCount(0);
  await ann.button('Start the game').click();
  for (const p of [ann, bob, dot, eve]) {
    await expect.poll(async () => (await p.turnOrder()).toSorted()).toEqual(['Ann', 'Bob', 'Dot', 'Eve']);
    await expect.poll(async () => (await p.cards()).length).toBe(3);
  }
  await expect(phone.page.getByRole('heading', { name: 'This game has already started' })).toBeVisible();
});

test('the lobby warns about factions that would rarely meet, and lets them start', async ({ meet }) => {
  const ann = await meet('Ann');
  const link = await createRoom(ann);
  await ann.join();
  const dot = await meet('Dot');
  await dot.open(link);
  await dot.join();
  await ann.button('Play Marquise de Cat').click();
  await dot.button('Play Woodland Alliance').click();
  for (const p of [ann, dot]) {
    const warning = p.page.getByRole('status').filter({ hasText: 'may not meet often enough' });
    await expect(warning).toContainText('Woodland Alliance 3');
  }
  await expect(ann.button('Start the game')).toBeEnabled();
});

// Not one of the people, whose tests fail as soon as anything is missing.
for (const kind of ['js', 'css']) {
  test(`while a new version goes live without its ${kind}, the page says so and tries again`, async ({
    page,
  }) => {
    let asked = 0;
    await page.route(`**/assets/*.${kind}`, (route) =>
      asked++ < 2 ? route.fulfill({ status: 404, body: 'Not found' }) : route.continue(),
    );
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.getByText('A new version of the game is going live.')).toBeVisible();
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15_000 });
    expect(asked).toBeGreaterThan(2);
    // The next time starts from the beginning.
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('root:reloads'))).toBeNull();
  });
}
