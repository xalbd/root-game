import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import {
  change,
  choose,
  createRoom,
  openRoom,
  startGameOfFour,
  startGameWithCorvids,
  startGameWithCouncil,
  startGameWithCult,
  startGameWithDiaspora,
  startGameWithDuchy,
  startGameWithHundreds,
  startGameWithKeepers,
  startGameWithKnaves,
  startGameWithRiverfolk,
  untilActing,
  whoDecides,
} from './play.ts';

/** A clearing's name starts with the one on the map, and says in words how many pieces the numbers on them stand for. */
const isNumberOnPiece = (rule: string, html: string) =>
  rule === 'label-content-name-mismatch' && html.startsWith('<g data-drop="clearing:');

/** What a program can find: names, roles, contrast, sizes. Whether it makes sense to a listener takes a person. */
async function expectAccessible({ page }: Person, where: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const found = violations.flatMap(({ id, help, nodes }) =>
    nodes
      .filter((n) => !isNumberOnPiece(id, n.html))
      .map((n) => `${where}: ${id}, ${help}\n  ${n.html.slice(0, 200)}\n  ${n.failureSummary}`),
  );
  expect.soft(found.join('\n')).toBe('');
}

test('no known accessibility problem on any screen', async ({ meet }) => {
  test.setTimeout(150_000);
  const host = await meet('Zoe');
  await host.open('/');
  await expectAccessible(host, 'start');
  await host.closeTab();
  await createRoom(host);
  await host.join();
  await expectAccessible(host, 'lobby');

  const { cats, birds, rebels, loner, players } = await startGameOfFour(meet);
  for (let i = 0; i < 40; i++) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  await untilActing(cats, players);
  // They may have no action left, or no warriors.
  const march = cats.seat('Ann').getByRole('button', { name: 'March' });
  while ((await march.getAttribute('aria-disabled')) === 'true') {
    await change(players, () => choose(cats));
    await untilActing(cats, players);
  }
  await cats.page.emulateMedia({ reducedMotion: 'reduce' });
  await expectAccessible(cats, 'table, your turn');
  await march.click();
  await expectAccessible(cats, 'board, marching');
  await march.click();
  await cats.button('Hide the list of choices').click();
  await expectAccessible(cats, 'table without the list');
  await expectAccessible(birds, 'table, waiting');
  await expectAccessible(loner, 'table, Vagabond');
  await expectAccessible(rebels, 'table, Alliance');

  for (const name of ['Ann', 'Bob', 'Dot', 'Eve']) {
    await cats.openBoard(name);
    await expectAccessible(cats, `details of ${name}`);
  }
  // A hand that was shown to them has a "Close" too.
  await cats.page.getByRole('button', { name: "Close Eve's board" }).click();
  await cats.button('As text').press('Enter');
  await expectAccessible(cats, 'map as text');
  await cats.button('As map').click();
  await cats.button('How to play').first().click();
  await expectAccessible(cats, 'how to play');
  await cats.page.keyboard.press('Escape');
  await cats.button('Options').click();
  await expectAccessible(cats, 'options');
  await cats.page.keyboard.press('Escape');
  // At the start of a turn, the summary of what the others did is there instead of the log.
  const recap = cats.page.getByRole('region', { name: 'Since your last turn' });
  if (await recap.isVisible()) await recap.getByRole('button', { name: 'Close' }).click();
  await cats.log.getByRole('button', { name: 'Look back' }).click();
  await expectAccessible(cats, 'looking back');
});

test('nor on the board of the Cult', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, lizards, players } = await startGameWithCult(meet);
  await expectAccessible(lizards, 'table, Cult, first turns');
  for (let i = 0; i < 40; i++) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  await expectAccessible(lizards, 'table, Cult');
  await expectAccessible(cats, 'table with the Cult');
  await cats.openBoard('Lia');
  await expectAccessible(cats, 'details of the Cult');
});

test('nor while leaders and characters lie there to be chosen', async ({ meet }) => {
  const { players } = await openRoom(meet, '/', {
    Ann: 'Marquise de Cat',
    Bob: 'Eyrie Dynasties',
    Eve: 'Vagabond',
  });
  for (const label of ['Choose your leader', 'Choose your character']) {
    const cards = players.map((p) => p.page.getByRole('group', { name: label }));
    const chooser = async () => {
      const open = await Promise.all(cards.map((c) => c.isVisible()));
      return players[open.indexOf(true)];
    };
    while (!(await chooser())) {
      const next = await whoDecides(players);
      if (await chooser()) break;
      await change(players, () => choose(next));
    }
    await expectAccessible((await chooser()) as Person, label);
  }
});

test('nor on the board of the Riverfolk, or when somebody buys from them', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, birds, otters, players } = await startGameWithRiverfolk(meet);
  await expectAccessible(otters, 'table, Riverfolk, first turns');
  let isSeen = false;
  for (let i = 0; i < 40; i++) {
    const next = await whoDecides(players);
    if (!isSeen && next !== otters && (await next.page.getByText('Buy Riverboats').isVisible())) {
      await expectAccessible(next, 'table, buying services');
      isSeen = true;
    }
    await change(players, () => choose(next));
  }
  expect(isSeen).toBe(true);
  await expectAccessible(otters, 'table, Riverfolk');
  await expectAccessible(birds, 'table with the Riverfolk');
  await cats.openBoard('Rio');
  await expectAccessible(cats, 'details of the Riverfolk');
});

test('nor on the board of the Corvids', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, crows, players } = await startGameWithCorvids(meet);
  await expectAccessible(crows, 'table, Corvids, first turns');
  for (let i = 0; i < 40; i++) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  await expectAccessible(crows, 'table, Corvids');
  await expectAccessible(cats, 'table with the Corvids');
  await cats.openBoard('Cora');
  await expectAccessible(cats, 'details of the Corvids');
});

test('nor on the board of the Duchy, or in the Burrow', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, moles, players } = await startGameWithDuchy(meet);
  await expectAccessible(moles, 'table, Duchy, first turns');
  for (let i = 0; i < 40; i++) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  await expectAccessible(moles, 'table, Duchy');
  await expectAccessible(cats, 'table with the Duchy');
  await cats.openBoard('Mo');
  await expectAccessible(cats, 'details of the Duchy');
});

test('nor on the board of the Hundreds, or while they choose a mood', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, rats, players } = await startGameWithHundreds(meet);
  await expectAccessible(rats, 'table, Hundreds, first turns');
  let isSeen = false;
  for (let i = 0; i < 40; i++) {
    const next = await whoDecides(players);
    if (!isSeen && next === rats && (await rats.button(/^Bitter/).isVisible())) {
      await expectAccessible(rats, 'table, choosing a mood');
      isSeen = true;
    }
    await change(players, () => choose(next));
  }
  expect(isSeen).toBe(true);
  await expectAccessible(rats, 'table, Hundreds');
  await expectAccessible(cats, 'table with the Hundreds');
  await cats.openBoard('Rex');
  await expectAccessible(cats, 'details of the Hundreds');
});

test('nor on the board of the Keepers, with relics in the forests', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, badgers, players } = await startGameWithKeepers(meet);
  await expectAccessible(badgers, 'table, Keepers, first turns');
  for (let i = 0; i < 40; i++) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  await expectAccessible(badgers, 'table, Keepers');
  await expectAccessible(cats, 'table with the Keepers');
  await cats.openBoard('Kai');
  await expectAccessible(cats, 'details of the Keepers');
});

test('nor on the board of the Diaspora, with frogs in every pile', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, frogs, players } = await startGameWithDiaspora(meet);
  await expectAccessible(frogs, 'table, Diaspora, first turns');
  for (let i = 0; i < 40; i++) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  await expectAccessible(frogs, 'table, Diaspora');
  await expectAccessible(cats, 'table with the Diaspora');
  await cats.openBoard('Fern');
  await expectAccessible(cats, 'details of the Diaspora');
});

test('nor on the board of the Knaves, with warriors in the forests', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, knaves, players } = await startGameWithKnaves(meet);
  await expectAccessible(knaves, 'table, Knaves, first turns');
  for (let i = 0; i < 40; i++) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  await expectAccessible(knaves, 'table, Knaves');
  await expectAccessible(cats, 'table with the Knaves');
  await cats.openBoard('Nell');
  await expectAccessible(cats, 'details of the Knaves');
});

test('nor on the board of the Council, with assemblies on the map', async ({ meet }) => {
  test.setTimeout(150_000);
  const { cats, bats, players } = await startGameWithCouncil(meet);
  await expectAccessible(bats, 'table, Council, first turns');
  for (let i = 0; i < 40; i++) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  await expectAccessible(bats, 'table, Council');
  await expectAccessible(cats, 'table with the Council');
  await cats.openBoard('Tia');
  await expectAccessible(cats, 'details of the Council');
});
