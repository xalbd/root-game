import { expect, test } from './fixtures.ts';
import { allowAnyFaction, change, choose, createRoom } from './play.ts';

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
  await allowAnyFaction(ann);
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

test('Clockwork bots take the place of others, play as chosen, and show what they do', async ({ meet }) => {
  const ann = await meet('Ann');
  await ann.open('/');
  await ann.button('Play against bots').click();
  await ann.button('Choose Clockwork bots').click();
  const sheet = ann.page.getByRole('dialog', { name: 'Clockwork bots' });
  await expect(sheet.getByText('Not together with')).toContainText('Marquise de Cat');
  await expect(sheet.getByRole('button', { name: 'Add the Mechanical Marquise' })).toHaveCount(0);
  for (const name of ['Electric Eyrie', 'Automated Alliance', 'Vagabot'])
    await sheet.getByRole('button', { name: `Add the ${name}` }).click();
  const eyrie = sheet.getByRole('listitem', { name: 'Electric Eyrie' });
  await eyrie.getByRole('button', { name: 'Nightmare' }).click();
  await expect(eyrie.getByRole('button', { name: 'Nightmare' })).toHaveAttribute('aria-pressed', 'true');
  await eyrie.getByRole('checkbox', { name: 'Swoop' }).click();
  await expect(eyrie.getByRole('checkbox', { name: 'Swoop' })).toBeChecked();
  const vagabot = sheet.getByRole('listitem', { name: 'Vagabot' });
  await vagabot.getByRole('checkbox', { name: 'Tinker' }).click();
  await expect(vagabot.getByRole('checkbox', { name: 'Tinker' })).toBeChecked();
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(ann.page.getByRole('heading', { name: 'Players (4 of 6)' })).toBeVisible();
  await ann.button('Change hirelings').click();
  await expect(ann.page.getByText('Clockwork bots play only without hirelings.')).toBeVisible();
  await ann.page.keyboard.press('Escape');
  await ann.button('Start the game').click();
  await expect.poll(() => ann.mustDecide(), { timeout: 90_000 }).toBe(true);
  const others = ann.page.getByRole('list', { name: 'The other players' });
  await expect(others).toContainText('No hand, no ambushes');
  await expect(others).toContainText('Swoop');
  // Its character is dealt when its turn to set up comes.
  await expect
    .poll(
      async () => {
        if (await ann.mustDecide()) await change([ann], () => choose(ann));
        return others.textContent();
      },
      { timeout: 90_000 },
    )
    .toContain('Tinker');
});

test('people buy from the Riverfolk Robots, beside the other bots of the second box', async ({ meet }) => {
  // Ann may be last, after a whole turn of each bot, one step at a time.
  test.slow();
  const ann = await meet('Ann');
  await createRoom(ann);
  await ann.join();
  await allowAnyFaction(ann);
  await ann.button('Play Marquise de Cat').click();
  await ann.button('Choose Clockwork bots').click();
  const sheet = ann.page.getByRole('dialog', { name: 'Clockwork bots' });
  for (const name of ['Drillbit Duchy', 'Cogwheel Corvids', 'Logical Lizards', 'Riverfolk Robots']) {
    await sheet.getByRole('button', { name: `Add the ${name}` }).click();
    await expect(sheet.getByRole('button', { name: `Remove the ${name}` })).toBeEnabled();
  }
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(ann.page.getByRole('list', { name: 'Clockwork bots in this game' })).toContainText(
    'Riverfolk Robots: Normal',
  );
  await ann.button('Start the game').click();
  const others = ann.page.getByRole('list', { name: 'The other players' });
  const boats = others.getByRole('button', { name: /Buy .*Riverboats/ });
  await expect(async () => {
    if ((await boats.count()) === 0 && (await ann.mustDecide())) await change([ann], () => choose(ann));
    expect(await boats.count()).toBe(1);
  }).toPass({ timeout: 120_000 });
  await expect(others.getByRole('list', { name: 'Their Market, open to everyone' })).toBeVisible();
  await boats.click();
  await expect(others).toContainText('has Riverboats this turn');
});

test('a second Vagabond joins the first (Law 9.7)', async ({ meet }) => {
  const ann = await meet('Ann');
  await createRoom(ann);
  await ann.join();
  await allowAnyFaction(ann);
  await expect(ann.page.getByText('Once somebody else plays the Vagabond.')).toBeVisible();
  await expect(ann.button('Play Second Vagabond')).toHaveCount(0);
  await ann.button('Add a bot as Vagabond').click();
  await ann.button('Play Second Vagabond').click();
  await ann.button('Add a bot as Marquise de Cat').click();
  await ann.button('Start the game').click();
  await expect.poll(() => ann.mustDecide(), { timeout: 90_000 }).toBe(true);
  await expect(ann.banner).toContainText('Choose your character');
  await change([ann], () => choose(ann));
});

test('factions are drafted, set up at homelands, and three of five cards kept (Law 19)', async ({ meet }) => {
  const ann = await meet('Ann');
  await createRoom(ann);
  await ann.join();
  await allowAnyFaction(ann);
  await ann.button('Change setup').click();
  const sheet = ann.page.getByRole('dialog', { name: 'Setup' });
  await sheet.getByRole('button', { name: 'Play with: Advanced setup with a draft' }).click();
  await expect(sheet.getByText("This game's setup")).toBeVisible();
  // One takes the place of the other (Law 18.2.1).
  // Ticked once the server agrees, so not `check`, which looks at once.
  await sheet.getByRole('checkbox', { name: 'Knaves of the Deepwood' }).click();
  await expect(sheet.getByRole('checkbox', { name: 'Vagabond', exact: true })).not.toBeChecked();
  await sheet.getByRole('button', { name: 'Close' }).click();
  for (const bots of [1, 2]) {
    await ann.button('Add a bot').click();
    await expect(ann.page.getByText('Drafts a faction')).toHaveCount(bots + 1);
  }
  await ann.button('Start the game').click();
  const pool = ann.page.getByRole('group', { name: 'Factions to choose from' });
  await expect(ann.banner).toBeVisible();
  await expect(ann.banner).toContainText('Choose your faction', { timeout: 90_000 });
  await pool.getByRole('button').first().click();
  await expect(pool).toHaveCount(0);
  const hand = ann.page.getByRole('region', { name: 'Your hand' });
  await expect
    .poll(
      async () => {
        // In this order: a question that comes up in between would be answered as if it were the last one.
        const mustDecide = await ann.mustDecide();
        const text = (await ann.banner.textContent()) ?? '';
        if (!text.includes('keep the other 3') && mustDecide) await change([ann], () => choose(ann));
        return text;
      },
      { timeout: 90_000 },
    )
    .toContain('keep the other 3');
  await expect(hand.getByRole('listitem')).toHaveCount(5);
  await change([ann], () => choose(ann));
  await expect(hand.getByRole('listitem')).toHaveCount(3);
});

test('six play at one table, but at most four of them start in corners', async ({ meet }) => {
  const ann = await meet('Ann');
  await ann.open('/');
  await ann.button('Play against bots').click();
  await allowAnyFaction(ann);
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
