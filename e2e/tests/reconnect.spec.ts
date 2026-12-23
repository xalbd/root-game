import { expect, test } from './fixtures.ts';
import { change, choose, openGame, startGame, untilActing } from './play.ts';

test('a player who drops out gets their seat, hand and open question back', async ({ meet }) => {
  const { link, cats: first, birds: second, players } = await openGame(meet);
  while (!(await second.mustDecide())) await change(players, () => choose(first));
  const cards = await second.cards();
  expect(cards).toHaveLength(3);

  await second.closeTab();
  await expect(first.seat(second.name)).toContainText('Away');
  await second.open(link);
  await expect(second.banner).toContainText('Set up your side');
  expect(await second.cards()).toEqual(cards);
  await expect(second.seat(second.name)).toContainText('(you)');
  await expect(first.seat(second.name)).not.toContainText('Away');

  await second.context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await second.button('Options').click();
  await second.button('Copy personal link').click();
  await expect(second.button('Copied')).toBeVisible();
  const personalLink = await second.page.evaluate(() => navigator.clipboard.readText());
  expect(personalLink).toBe(`${link}#t=${[...second.tokens].join()}`);

  const phone = await meet(second.name);
  await phone.open(personalLink);
  await expect(phone.banner).toContainText('Set up your side');
  expect(phone.page.url()).toBe(link);
  expect(await phone.cards()).toEqual(cards);
  await expect(phone.seat(second.name)).toContainText('(you)');

  const everyone = [...players, phone];
  await change(everyone, () => phone.button(/^Despot/).click());
  for (const p of everyone)
    await expect(p.log).toContainText(
      /(Bob chose the Despot as their|You chose the Despot as your) leader\./,
    );
  await expect(second.banner.getByText('Set up your side')).toHaveCount(0);
});

test('with too many tabs open, the oldest stops and does not fight for its place', async ({ meet }) => {
  const { link, cats: first, players } = await startGame(meet);
  await untilActing(first, players);
  const oldest = first.page;
  for (let i = 0; i < 5; i++) {
    await first.open(link);
    await expect(first.banner).toContainText('Your turn');
  }
  await expect(oldest.getByRole('alert')).toContainText('open in too many tabs');
  for (const place of ['Your actions', 'Your board']) {
    const inPlace = oldest.getByRole('region', { name: place });
    await expect(inPlace.getByRole('button', { name: 'End turn' })).toBeDisabled();
  }
  await change(players, () => first.button(/^Recruit/).click());

  await oldest.getByRole('button', { name: 'Reconnect' }).click();
  await expect(oldest.getByRole('heading', { name: /2 left/ })).toBeVisible();
  await expect(oldest.getByRole('button', { name: 'Reconnect' })).toHaveCount(0);
});

test('a page from before an update loads the new version, and the game goes on', async ({ meet }) => {
  const { cats, players } = await startGame(meet);
  await untilActing(cats, players);
  const cards = await cats.cards();
  const { page, context } = cats;
  await page.route('/', async (route) => {
    const reply = await route.fetch();
    await route.fulfill({
      response: reply,
      body: (await reply.text()).replace(/index-[\w-]+\.js/, 'index-new.js'),
    });
  });
  await page.evaluate(() => Object.assign(window, { old: true }));
  await context.setOffline(true);
  await expect(page.getByText('Connection lost, so this may be out of date')).toBeVisible();
  await context.setOffline(false);
  await expect.poll(() => page.evaluate(() => 'old' in window).catch(() => true)).toBe(false);
  await expect(cats.button('End turn')).toBeEnabled();
  expect(await cats.cards()).toEqual(cards);
});
