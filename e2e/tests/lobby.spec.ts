import { expect, test } from './fixtures.ts';
import { createRoom } from './play.ts';

test('friends join by link, someone who joined twice is removed, and the game starts', async ({ meet }) => {
  const ann = await meet('Ann');
  const link = await createRoom(ann);
  await ann.join();
  await expect(ann.button('Start the game')).toBeDisabled();

  const bob = await meet('Bob');
  await bob.open(link);
  await expect(bob.page.getByRole('heading', { name: 'Players (1 of 4)' })).toBeVisible();
  await expect(bob.page.getByRole('heading', { name: 'Join this game' })).toBeVisible();
  await expect(bob.button('Start the game')).toHaveCount(0);
  await expect(ann.page.getByRole('heading', { name: 'Players (1 of 4)' })).toBeVisible();
  await bob.join();
  await expect(ann.page.getByRole('heading', { name: 'Players (2 of 4)' })).toBeVisible();

  const phone = await meet('Bobby');
  await phone.open(link);
  await phone.join();
  await expect(ann.page.getByRole('heading', { name: 'Players (3 of 4)' })).toBeVisible();
  await expect(ann.button('Remove Bobby')).toHaveCount(0);
  await phone.closeTab();
  await ann.button('Remove Bobby').click();
  for (const p of [ann, bob]) {
    await expect(p.page.getByRole('heading', { name: 'Players (2 of 4)' })).toBeVisible();
    await expect(p.page.getByText('Bobby')).toHaveCount(0);
  }
  await phone.open(link);
  await expect(phone.page.getByRole('alert')).toContainText("personal link doesn't work");
  await expect(phone.button('Join')).toBeVisible();

  await ann.button('Start the game').click();
  for (const p of [ann, bob]) {
    expect((await p.turnOrder()).toSorted()).toEqual(['Ann', 'Bob']);
    await expect(p.hand.getByRole('heading')).toHaveText('Your hand (3)');
  }
  await expect(phone.page.getByRole('heading', { name: 'This game has already started' })).toBeVisible();
});
