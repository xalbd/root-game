import { expect, test } from './fixtures.ts';
import { attackInTheMiddle, change, startGame } from './play.ts';

test('a player who drops out gets their seat, hand and open question back', async ({ meet }) => {
  const { link, first, second, players } = await startGame(meet);
  await change(players, () => attackInTheMiddle(first, second));
  await expect(second.banner).toContainText('Your decision');
  const cards = await second.cards();
  expect(cards).toHaveLength(3);

  await second.closeTab();
  await expect(first.seat(second.name)).toContainText('Away');
  await second.open(link);
  await expect(second.banner).toContainText('Your decision');
  expect(await second.cards()).toEqual(cards);
  await expect(second.seat(second.name)).toContainText('You');
  await expect(first.seat(second.name)).toContainText('Here');

  await second.context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await second.button('Links').click();
  await second.button('Copy personal link').click();
  await expect(second.button('Copied')).toBeVisible();
  const personalLink = await second.page.evaluate(() => navigator.clipboard.readText());
  expect(personalLink).toBe(`${link}#t=${[...second.tokens].join()}`);

  const phone = await meet(second.name);
  await phone.open(personalLink);
  await expect(phone.banner).toContainText('Your decision');
  expect(phone.page.url()).toBe(link);
  expect(await phone.cards()).toEqual(cards);
  await expect(phone.seat(second.name)).toContainText('You');

  const everyone = [...players, phone];
  await change(everyone, () => phone.button('No ambush').click());
  await expect(first.banner).toContainText('Your turn');
  await change(everyone, () => first.button('End turn').click());
  await expect(second.banner).toContainText('Your turn');
});
