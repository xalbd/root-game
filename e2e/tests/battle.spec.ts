import { expect, test } from './fixtures.ts';
import { attack, change, choose, startGame, untilActing, whoDecides } from './play.ts';

test('the defender is asked about an ambush while the attacker only sees that they wait', async ({
  meet,
}) => {
  const { cats, birds, players } = await startGame(meet);
  // The Eyrie are asked only while they hold a card, so a turn without one goes by.
  for (;;) {
    await untilActing(cats, players);
    await attack(cats, birds, players);
    if (await birds.button('No ambush').isVisible()) break;
    await expect(async () => {
      expect(await birds.cards()).toHaveLength(0);
    }).toPass();
    while ((await whoDecides(players)) === cats) await change(players, () => choose(cats));
  }

  await expect(cats.banner).toContainText('Your turn, on hold');
  await expect(cats.banner).toContainText('Waiting on Bob: deciding whether to ambush');
  await expect(cats.actions).toContainText('Nothing for you to do right now.');
  await expect(cats.page.getByText(/Play Ambush|No ambush/)).toHaveCount(0);

  await expect(birds.banner).toContainText('Your decision');
  for (const p of players) {
    const battle = p.page.getByRole('region', { name: 'Battle', exact: true });
    await expect(battle).toContainText('Ann');
    await expect(battle).toContainText('Bob');
    await expect(p.page.getByRole('button', { name: /battle here now/ })).toHaveCount(1);
  }
  await change(players, () => birds.button('No ambush').click());
  for (const p of players) {
    await expect(p.logInBattle).toContainText(/(Ann attacked (Bob|you)|You attacked Bob) in/);
    await expect(p.logInBattle).toContainText(/(Bob|You) played no ambush\./);
    await expect(p.logInBattle).toContainText(/Dice: \d and \d\./);
    await expect(p.page.getByRole('region', { name: /^Battle/ })).toContainText(/(Deals|dealt) \d hits?/);
  }
});

test('who said no to ambushes in advance is not waited for, and the attacker sees what they always see', async ({
  meet,
}) => {
  const { cats, birds, players } = await startGame(meet);
  await untilActing(cats, players);
  const no = birds.page.getByRole('checkbox', { name: /^No ambushes until my next turn/ });
  await no.click();
  await expect(no).toBeChecked();
  await attack(cats, birds, players);
  await expect(cats.banner).toContainText('Bob: deciding whether to ambush');
  const { version } = cats;
  await expect.poll(() => cats.shownVersion(), { timeout: 15_000 }).toBeGreaterThan(version);
  await expect(cats.logInBattle).toContainText(/Bob .*ambush/);
  expect(birds.received.filter((text) => text.includes('"declinesAmbushes":true')).length).toBeGreaterThan(0);
  expect(cats.received.filter((text) => text.includes('"declinesAmbushes":true'))).toEqual([]);
});
