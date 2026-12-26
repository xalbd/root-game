import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { change, choose, openRoom, startGameOfFour, untilActing, whoDecides } from './play.ts';

const NAMES = ['Ann', 'Bob', 'Dot', 'Eve'];
const MAX_CHOICES = 1500;

test('four players see how everyone stands, and the Vagabond slips out of the forest and explores', async ({
  meet,
}) => {
  test.setTimeout(240_000);
  const { cats, loner, players } = await startGameOfFour(meet, 'Tinker');
  const others = players.filter((p) => p !== loner);
  for (const p of others) await expect(p.banner).toContainText('Waiting on Eve: choosing where to start');
  // Next to Fox 6, which has a ruin.
  const map = loner.page.getByRole('group', { name: 'Map' });
  await change(players, () => map.getByRole('button', { name: /^Forest D\b/ }).click());

  for (const p of players) {
    await expect(p.log).toContainText(
      /(Eve plays|You play) the Tinker, with boots, a torch, a bag, and a hammer\./,
    );
    for (const name of NAMES) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });
    const eve = p.seat('Eve');
    await expect(eve.getByRole('list', { name: 'Open quests' }).getByRole('listitem')).toHaveCount(3);
    if (p === loner) continue;
    await expect(eve.getByRole('list', { name: 'Relationships' })).toContainText('Ann: Indifferent');
    await expect(eve).toContainText(/Face up\s*Bag, Boot, Hammer, Torch/);
  }
  await cats
    .seat('Eve')
    .getByRole('button', { name: /Read the quest$/ })
    .first()
    .click();
  await expect(cats.page.getByText(/the Vagabond can complete this quest/)).toBeVisible();
  await cats.page.keyboard.press('Escape');

  await untilActing(loner, players, 'Stay here');
  for (const p of others)
    await expect(p.banner).toContainText('Waiting on Eve: deciding whether to slip away');
  await change(players, () => loner.clearing('Fox 6').click());
  for (const p of players)
    await expect(p.log).toContainText(/(Eve|You) moved (their|your) pawn from forest [A-G] to Fox 6\./);

  await untilActing(loner, players);
  await change(players, () => loner.button(/^Explore the ruin/).click());
  for (const p of players) {
    await expect(p.log).toContainText(/(Eve|you) took .+ from the ruin in Fox 6\./);
    await expect(p.log).toContainText(/(Eve|You) scored 1 point for exploring a ruin\./);
    if (p === loner)
      await expect(p.seat('Eve').getByRole('button', { name: 'Torch, face down' })).toBeVisible();
    else await expect(p.seat('Eve')).toContainText(/Face down\s*Torch/);
    expect(await p.score('Eve')).toBe(1);
  }
});

test('two Vagabonds explore the same ruin, which shows what is left until it is gone', async ({ meet }) => {
  test.setTimeout(240_000);
  const { players } = await openRoom(meet, '/', {
    Ann: 'Marquise de Cat',
    Eve: 'Vagabond',
    Wes: 'Second Vagabond',
  });
  const cats = players[0] as Person;
  const place = (p: Person) => p.map.getByRole('button', { name: /^Fox 6 / });
  for (;;) {
    const p = await whoDecides(players);
    if (await p.button('Stay here').isVisible()) break;
    const character = p.button(/^(Tinker|Thief)/).first();
    const forest = p.map.getByRole('button', { name: /^Forest D\b/ });
    if (p === cats) await change(players, () => choose(p));
    else if (await character.isVisible()) await change(players, () => character.click());
    // The pawn of the other may stand in its middle.
    else await change(players, () => forest.press('Enter'));
  }
  for (const p of players) await expect(place(p)).toHaveAccessibleName(/1 under a ruin with 2 items/);

  const explored = new Set<Person>();
  while (explored.size < 2) {
    const p = await whoDecides(players);
    const slip = p.button('Stay here');
    const explore = p.button(/^Explore the ruin/);
    if (p === cats || explored.has(p)) await change(players, () => choose(p, true));
    else if (await slip.isVisible()) await change(players, () => p.clearing('Fox 6').click());
    else if (await explore.isEnabled({ timeout: 1000 }).catch(() => false)) {
      await change(players, () => explore.click());
      if (explored.size === 0) await change(players, () => choose(p));
      explored.add(p);
      const left = 2 - explored.size;
      for (const other of players)
        if (left) await expect(place(other)).toHaveAccessibleName(/1 under a ruin with 1 item\b/);
        else await expect(place(other)).not.toHaveAccessibleName(/ruin/);
    } else await change(players, () => choose(p, true));
  }
});

test('a whole game with all four factions', async ({ meet }) => {
  test.setTimeout(600_000);
  const { cats, players } = await startGameOfFour(meet);
  const over = cats.page.getByRole('heading', { name: / won( the game)?$/, level: 3 });
  const scoresFor = (p: Person) => Promise.all(NAMES.map((name) => scoreOf(p, name)));

  for (let i = 0; !(await over.isVisible()); i++) {
    expect(i, 'choices made').toBeLessThan(MAX_CHOICES);
    const player = await whoDecides(players);
    await change(players, () => choose(player));
    if (cats.states.at(-1)?.status === 'finished') await expect(over).toBeVisible();
  }
  const [scores, ...rest] = await Promise.all(players.map(scoresFor));
  for (const other of rest) expect(other).toEqual(scores);
  const result = await cats.actions.getByRole('listitem').allInnerTexts();
  expect(result).toHaveLength(4);
  for (const p of players) expect(await p.actions.getByRole('listitem').allInnerTexts()).toEqual(result);

  // The result of all four is in sight, also on a laptop.
  const cut = () => cats.actions.evaluate((x) => x.scrollHeight - x.clientHeight);
  const expectAllInSight = async () => {
    for (const [width, height] of [
      [1440, 900],
      [1440, 789],
      [1280, 720],
    ] as const) {
      await cats.page.setViewportSize({ width, height });
      await expect.poll(cut, `cut off at ${width} by ${height}`).toBeLessThanOrEqual(1);
    }
  };
  await expectAllInSight();

  // Also once somebody goes on to another game.
  const other = players.find((p) => p !== cats) as Person;
  await other.button('Play again').click();
  await expect(cats.button('Join next game')).toBeVisible();
  await expectAllInSight();
});

/** Someone who gave up points for dominance or a coalition shows that instead. */
const scoreOf = (p: Person, name: string) => p.seat(name).locator('[data-score] strong').innerText();
