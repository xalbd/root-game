import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { change, choose, startGameOfThree, untilActing } from './play.ts';

const NAMES = ['Ann', 'Bob', 'Dot'];

test('three players, with sympathy, new supporters and an Outrage that each sees in their own way', async ({
  meet,
}) => {
  test.setTimeout(240_000);
  const { cats, birds, rebels, players } = await startGameOfThree(meet);
  const others = [cats, birds];
  // Everyone can see how everyone stands, without scrolling.
  for (const p of players) {
    for (const name of NAMES) await expect(p.seat(name)).toBeInViewport({ ratio: 1 });
  }

  await untilActing(rebels, players, 'Go to Daylight');
  await expect(rebels.secrets('Your supporters').getByRole('listitem')).toHaveCount(3);
  for (const p of others) await expect(p.secrets('Your supporters')).toHaveCount(0);
  // Nothing else can be done yet, so the choice of a clearing is there at once.
  await change(players, () => choose(rebels));
  for (const p of players) {
    await expect(p.log).toContainText(/(Dot|You) placed a sympathy token in \w+ \d+\./);
    await expect(p.seat('Dot')).toContainText(/\D[12] of 5/);
  }

  // Between two questions neither button is there for a moment.
  const [onward, mobilize] = [rebels.button('Go to Daylight'), rebels.button('Mobilize a supporter')];
  await expect(async () => {
    if (await onward.isVisible()) await change(players, () => onward.click());
    await expect(mobilize).toBeVisible({ timeout: 1000 });
  }).toPass();
  const before = await rebels.secrets('Your supporters').or(rebels.hand).getByRole('listitem').count();
  expect(before).toBe(3);
  const [card] = await rebels.cards();
  await mobilize.click();
  await change(players, () =>
    rebels.actions.getByRole('button', { name: card, exact: true }).first().click(),
  );
  await expect(rebels.log).toContainText(`You added ${card} to your supporters. Only you see which.`);
  for (const p of others) await expect(p.log).toContainText('Dot added a card to their supporters.');

  await marchIntoSympathy(cats, players);
  for (const p of [birds, rebels]) {
    await expect(p.banner).toContainText('Waiting on Ann: paying for Outrage');
    await expect(p.actions).toContainText('Nothing for you to do right now.');
    await expect(p.page.getByText(/^Give |Show your hand/)).toHaveCount(0);
  }

  const hand = await cats.cards();
  const isFull = (await birds.seat('Dot').textContent())?.includes('5 of 5');
  const show = cats.button('Show your hand to the Alliance');
  if (await show.isVisible()) {
    // Not always empty: a hand seen with Codebreakers stays until it is closed.
    const seenBy = () => Promise.all(others.map((p) => p.secrets('Shown to you').allTextContents()));
    const seenBefore = await seenBy();
    await change(players, () => show.click());
    const shown = rebels.secrets('Shown to you');
    await expect(shown).toContainText(/Ann( showed you their hand\.|'s hand:)/);
    for (const name of hand) {
      await expect(shown.getByRole('button', { name: `${name}, read the card` }).first()).toBeVisible();
    }
    expect(await seenBy()).toEqual(seenBefore);
    await expect(birds.log).toContainText('Ann showed Dot their hand.');
    await shown.getByRole('button', { name: 'Close' }).click();
    await expect(shown).toHaveCount(0);
  } else {
    await change(players, () => choose(cats));
    const rest = await cats.cards();
    expect(rest).toHaveLength(hand.length - 1);
    const given = hand.find((name, i) => rest[i] !== name);
    // Without a base the Alliance holds five supporters, and everybody sees what doesn't fit.
    if (isFull) {
      await expect(cats.log).toContainText(`you discarded ${given}`);
      for (const p of [rebels, birds]) await expect(p.log).toContainText(`Ann discarded ${given}`);
    } else {
      const only = 'Only the two of you see which.';
      await expect(cats.log).toContainText(`You added ${given} to Dot's supporters. ${only}`);
      await expect(rebels.log).toContainText(`Ann added ${given} to your supporters. ${only}`);
      await expect(birds.log).toContainText("Ann added a card to Dot's supporters.");
    }
  }
});

/** Let them play until the Marquise can march to a sympathetic clearing and has cards to pay with. */
async function marchIntoSympathy(cats: Person, players: Person[]) {
  const outrage = cats.actions.getByRole('heading', { name: /^Outrage/ });
  const map = cats.page.getByRole('group', { name: 'Map' });
  for (;;) {
    await untilActing(cats, players);
    const sympathetic = map.getByRole('button', { name: /sympathy token/ });
    for (let i = 0; i < (await sympathetic.count()); i++) {
      await sympathetic.nth(i).click();
      if (await cats.button('March to here').isVisible()) {
        await change(players, async () => {
          await cats.button('March to here').click();
          await choose(cats);
        });
        if (await outrage.isVisible()) return;
        break;
      }
      await cats.button('Cancel').click();
    }
    // Without cards there was nothing to ask. On to the next turn.
    while (await cats.mustDecide()) await change(players, () => choose(cats));
  }
}
