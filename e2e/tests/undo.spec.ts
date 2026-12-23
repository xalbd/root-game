import { expect, test } from './fixtures.ts';
import { attack, change, choose, startGame, untilActing, whoDecides } from './play.ts';

test('undo is free after recruiting, but after the dice were rolled everyone must agree', async ({
  meet,
}) => {
  const { cats, birds, players } = await startGame(meet);
  await untilActing(cats, players);
  const supply = cats.seat('Ann').getByTitle('Warriors not on the map');
  const before = await supply.textContent();

  await change(players, () => cats.button(/^Recruit/).click());
  expect(await supply.textContent()).not.toBe(before);
  await change(players, () => cats.button('Undo').click());
  await expect(supply).toHaveText(before ?? '');
  // Before that, Bob set up their side. Taking back anything from then on needs Bob's agreement.
  await expect(cats.button('Undo')).toHaveCount(0);
  await expect(cats.button('Ask to undo')).toBeEnabled();

  await attack(cats, birds, players);
  // Asked about an ambush or not, everyone's answers lead to a roll, unless an ambush ends the battle before it.
  // That was the other player's choice, so it can't be taken back freely either.
  const past = /Dice: |(Bob|You) ambushed/;
  while (!(await cats.logInBattle.getByText(past).count())) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  const version = cats.version;
  await cats.button('Ask to undo').click();
  await expect(cats.page.getByRole('region', { name: 'Request to undo' })).toContainText(
    'Still to answer: Bob',
  );
  // Nothing is taken back until the other player agrees.
  await expect(cats.logInBattle).toContainText(past);
  expect(cats.version).toBe(version);
  await expect(birds.page.getByRole('region', { name: 'Request to undo' })).toContainText(
    'Ann asked to take back their last action',
  );
  // The one who answers can read what it is about, and so could the one who asked.
  // It is the attack, or Ann's answer about an ambush if that came later.
  for (const p of players) {
    await expect(p.page.getByRole('region', { name: 'Request to undo' })).toContainText(
      /(last action|after it)\. ?(Ann|You) .+\. ?Still/,
    );
  }
  await change(players, () => birds.button('Agree to undo').click());

  for (const p of players) {
    await expect(p.page.getByRole('region', { name: 'Request to undo' })).toHaveCount(0);
    await expect(p.logInBattle).toContainText(/(Ann|You) took back an action, and everyone agreed\./);
    // Versions never go back, so that an old message can't match.
    expect(p.version).toBe(version + 1);
  }
  // The question that is open again, which comes after the battle if there is one.
  await expect(cats.actions.getByRole('heading').last()).toBeFocused();
});
