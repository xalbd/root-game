import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { change, choose, startGame, whoDecides } from './play.ts';

/** Someone without a token opens the room link and picks a player. */
async function askToRejoin(person: Person, link: string, as: string) {
  await person.open(link);
  await expect(person.page.getByRole('heading', { name: 'This game has already started' })).toBeVisible();
  await person.button(`Rejoin as ${as}`).click();
  await expect(person.waiting).toContainText('Waiting for another player to confirm');
}

test('a player whose browser is gone rejoins from the room link, and plays on', async ({ meet }) => {
  const { link, players } = await startGame(meet);
  const [ann, bob] = players as [Person, Person];
  const cards = await bob.cards();
  expect(cards).toHaveLength(3);
  await bob.context.close();
  await expect(ann.seat('Bob')).toContainText('Away');

  const bobAgain = await meet('Bob');
  await bobAgain.open(link);
  await expect(bobAgain.button('Rejoin as Ann')).toHaveCount(0);
  await bobAgain.closeTab();
  await askToRejoin(bobAgain, link, 'Bob');
  await expect(ann.rejoinPrompt).toContainText("Only agree if you know it's Bob: they will see Bob's hand.");

  // Play goes on meanwhile, and a reload doesn't lose the request.
  // If it is Ann's turn, it just ends, because a battle could need Bob.
  if (await ann.mustDecide()) {
    await ann.button('End turn').click();
    await change([ann], () => ann.button('End turn').click());
  }
  await expect(ann.banner).toContainText("Bob's turn");
  await bobAgain.page.reload();
  await expect(bobAgain.waiting).toBeVisible();
  expect(bobAgain.states.every((s) => s.you === null && s.view?.hand.length === 0)).toBe(true);
  expect(bobAgain.states.some((s) => s.view?.decisions.length)).toBe(false);

  await ann.button("Yes, that's Bob").click();
  await expect(bobAgain.banner).toContainText('Your turn');
  expect(await bobAgain.cards()).toEqual(cards);
  await expect(ann.rejoinPrompt).toHaveCount(0);
  await expect(ann.seat('Bob')).not.toContainText('Away');
  for (const p of [ann, bobAgain]) {
    await expect(p.log).toContainText(/(Bob|You) rejoined on a new device, confirmed by (Ann|you)\./);
  }

  await bobAgain.page.reload();
  await expect(bobAgain.banner).toContainText('Your turn');
  const both = [ann, bobAgain];
  while ((await whoDecides(both)) === bobAgain) await change(both, () => choose(bobAgain));
  await expect(ann.banner).toContainText('Your turn');
});

test('someone who is refused is told, still sees no hand, and can ask again', async ({ meet }) => {
  const { link, players } = await startGame(meet);
  const [ann, bob] = players as [Person, Person];
  await bob.context.close();
  const eve = await meet('Eve');
  await askToRejoin(eve, link, 'Bob');
  await ann.button('No').click();
  await expect(eve.alert).toContainText("Another player answered that you aren't Bob");
  await expect(eve.waiting).toHaveCount(0);
  await expect(ann.rejoinPrompt).toHaveCount(0);

  await eve.button('Just watch').click();
  await expect(eve.banner).toBeVisible();
  await expect(eve.hand).toHaveCount(0);
  // A request that is cut off by loading the page again would count as an error.
  await eve.page.evaluate(async () => void (await document.fonts.ready));
  await eve.page.reload();
  await expect(eve.banner).toBeVisible();
  await expect(eve.hand).toHaveCount(0);
  await eve.button('Rejoin as a player').click();
  await eve.button('Rejoin as Bob').click();
  await expect(ann.rejoinPrompt).toBeVisible();
  await eve.button('Cancel request').click();
  await expect(eve.alert).toContainText('You cancelled your request');
  await expect(ann.rejoinPrompt).toHaveCount(0);
  expect(eve.states.every((s) => s.you === null && s.view?.hand.length === 0)).toBe(true);
});

test('a player who comes back in their old browser ends the request of someone else', async ({ meet }) => {
  const { link, players } = await startGame(meet);
  const [ann, bob] = players as [Person, Person];
  const cards = await bob.cards();
  await bob.closeTab();
  const eve = await meet('Eve');
  await askToRejoin(eve, link, 'Bob');
  await expect(ann.rejoinPrompt).toBeVisible();

  await bob.open(link);
  await expect(bob.hand).toBeVisible();
  expect(await bob.cards()).toEqual(cards);
  await expect(ann.rejoinPrompt).toHaveCount(0);
  await expect(eve.alert).toContainText(
    'Bob is back in the game, so your request to rejoin as Bob was withdrawn.',
  );
  await expect(eve.page.getByText('Every player is connected')).toBeVisible();
  await expect(eve.button('Rejoin as Bob')).toHaveCount(0);
});
