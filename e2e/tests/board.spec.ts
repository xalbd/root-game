import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
  change,
  choose,
  startGame,
  startGameOfFour,
  startGameOfThree,
  untilActing,
  whoDecides,
} from './play.ts';

for (const by of ['mouse', 'keyboard'] as const) {
  test(`the Marquise plays a turn on their board and the map, by ${by}`, async ({ meet }) => {
    const { cats, players } = await startGame(meet);
    await untilActing(cats, players);
    const { page } = cats;
    const board = page.getByRole('region', { name: 'Your board' });
    const button = (name: string | RegExp) => board.getByRole('button', { name, exact: true });
    const use = async (what: Locator) => {
      if (by === 'mouse') return what.click();
      await what.focus();
      await page.keyboard.press('Enter');
    };
    const logged = async (words: RegExp) => {
      for (const p of players) await expect(p.log).toContainText(words);
    };

    // As a new player finds it.
    await use(cats.button('Hide the list of choices'));
    await expect(cats.actions.getByRole('button', { name: 'Recruit' })).toHaveCount(0);

    // What can't be done says why.
    const craft = button('Craft');
    if ((await craft.getAttribute('aria-disabled')) === 'true') {
      await craft.focus();
      await expect(board.getByRole('tooltip').filter({ visible: true })).toContainText(/Law 4\.1/);
    }

    // Pressed again, it is as if nothing had happened.
    const { choices } = cats;
    await use(button('March'));
    await expect(button('March')).toHaveAttribute('aria-pressed', 'true');
    await use(button('March'));
    await expect(button('March')).toHaveAttribute('aria-pressed', 'false');
    expect(cats.choices).toBe(choices);

    await use(button('March'));
    await expect(cats.banner).toContainText('from');
    await use(cats.clearing('Mouse 5'));
    await change(players, () => use(cats.clearing('Fox 6')));
    await logged(/(Ann|You) moved 1 warrior from Mouse 5 to Fox 6/);
    // The March is part of Daylight, so its end is too.
    const daylight = board.getByRole('group', { name: 'Daylight' });
    await change(players, () => use(daylight.getByRole('button', { name: 'End the March' })));

    await change(players, () => use(button('Recruit')));
    await logged(/(Ann|You) .*recruit/i);

    const sawmill = button(/^Sawmill: costs 1 wood/);
    await use(sawmill);
    await expect(sawmill).toHaveAttribute('aria-pressed', 'true');
    const lit = page.locator('[data-dropping][data-drop^="clearing:"]').first();
    if (by === 'mouse') await change(players, () => use(lit));
    else await change(players, () => use(cats.clearing('Mouse 5')));
    await logged(/for building a sawmill/);
    await expect(button(/^Sawmill: costs 2 wood/)).toBeVisible();

    await change(players, () => use(button('End turn')));
    await expect(button('End turn')).toHaveAttribute('aria-disabled', 'true');
    // The list stays as they left it.
    await untilActing(cats, players, 'All choices');
    await expect(cats.actions.getByRole('button', { name: 'Recruit' })).toHaveCount(0);
  });
}

test('the Eyrie play a turn on their board and the map', async ({ meet }) => {
  const { cats, birds, players } = await startGame(meet);
  for (;;) {
    const next = await whoDecides(players);
    // Not if they are only being attacked.
    if (next === birds && /Your turn/.test((await birds.banner.textContent()) ?? '')) break;
    // Ann does nothing if she goes first, or the Eyrie might be too weak for what follows.
    const end = cats.button('End turn');
    const isEnd = next === cats && (await end.isVisible()) && (await end.isEnabled());
    if (isEnd) await end.click(); // and once more, because she has actions left
    await change(players, () => (isEnd ? end.click() : choose(next)));
  }
  const { page } = birds;
  const board = page.getByRole('region', { name: 'Your board' });
  const button = (name: string | RegExp) => board.getByRole('button', { name });
  const decree = board.getByRole('group', { name: 'Decree' });

  await test.step('a card goes into the Decree', async () => {
    await birds.hand.locator('[data-grab^="card:"]').first().click();
    await change(players, () => decree.getByRole('button', { name: /^Build/ }).click());
    await expect(decree.getByRole('listitem')).toHaveCount(3);
    const no = button('Add no more');
    if (await no.isVisible()) await change(players, () => no.click());
  });

  await test.step('the Decree is carried out from left to right', async () => {
    await change(players, () => button('Resolve the Decree').click());
    // Only one army can move, so its arrows are there already. A drag can still be cancelled.
    const army = page.locator('[data-grab^="warrior:"][data-from="clearing:c12"]');
    const arrows = page.locator('[data-arrow]');
    await expect(arrows.first()).toBeVisible();
    await army.hover();
    await page.mouse.down();
    await birds.clearing('Mouse 7').hover();
    await expect(page.locator('[data-destination]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-destination]')).toHaveCount(0);
    await page.mouse.up();
    await expect(arrows.first()).toBeVisible();
    await expect(army).toBeVisible();
    await expect(birds.clearing('Mouse 7')).toHaveAccessibleName(/Ann rules/);
    await army.click();
    await birds.clearing('Mouse 7').click();
    await expect(birds.actions).toContainText('How many go?');
    // A second click takes it back, and a third asks again.
    await birds.clearing('Mouse 7').click();
    await expect(birds.actions).not.toContainText('How many go?');
    await birds.clearing('Mouse 7').click();
    await expect(birds.actions).toContainText('How many go?');
    await change(players, () => page.locator('[data-destination] [data-amount]').last().click());
    await button(/^Roost 2/).click();
    await birds.clearing('Mouse 7').click();
    const which = page
      .getByRole('region', { name: 'Your choice, here' })
      .getByRole('button', { name: /^(Build|Loyal Vizier)/ });
    await expect(which.or(button(/^Roost 3/)).first()).toBeVisible();
    if (await which.first().isVisible()) await change(players, () => which.first().click());
    await expect(button(/^Roost 3/)).toBeVisible();
  });

  await test.step('an order that is impossible brings turmoil and a new leader', async () => {
    await expect(birds.actions).toContainText("Turmoil! You can't");
    await expect(birds.actions).toContainText('a new leader takes over');
    await change(players, () => button(/^Fall into turmoil/).click());
    const leaders = board.getByRole('group', { name: 'Choose your leader' });
    await expect(leaders.getByRole('button')).toHaveCount(3);
    await change(players, () => leaders.getByRole('button', { name: /^Commander/ }).click());
    for (const p of players)
      await expect(p.log).toContainText(/(Bob|You) chose the Commander as (their|your) leader\./);
  });
});

test('the Alliance play a turn on their board and the map', async ({ meet }) => {
  const { rebels, players } = await startGameOfThree(meet);
  await untilActing(rebels, players, 'Go to Daylight');
  const { page } = rebels;
  const board = page.getByRole('region', { name: 'Your board' });
  const button = (name: string | RegExp) => board.getByRole('button', { name });
  const inHand = rebels.hand.locator('[data-grab^="card:"]');

  await test.step('sympathy leaves its track, and supporters pay', async () => {
    await expect(board.getByRole('group', { name: 'Supporters' })).toContainText('3 of 5');
    await button(/^Sympathy: costs 1 supporter, scores 0/).click();
    const { choices } = rebels;
    await page.locator('[data-dropping][data-drop^="clearing:"]').first().click();
    // Which of them pays is asked only if there is a choice.
    const pay = rebels.actions;
    await expect(async () => {
      if (rebels.choices === choices)
        await expect(pay.getByRole('button', { name: /^Spread sympathy/ })).toBeVisible({ timeout: 100 });
    }).toPass();
    if (rebels.choices === choices) {
      const one = rebels.secrets('Your supporters').getByRole('listitem').getByRole('button');
      await one.and(page.locator('[aria-pressed]')).first().click();
      await pay.getByRole('button', { name: /^Spread sympathy/ }).click();
    }
    await expect(button(/^Sympathy: costs 1 supporter, scores 1/)).toBeVisible();
    await expect(board.getByRole('group', { name: 'Supporters' })).toContainText('2 of 5');
  });

  await test.step('a card on the stack mobilizes it', async () => {
    while (await button('Go to Daylight').isVisible()) {
      await change(players, () => button('Go to Daylight').click());
    }
    await rebels.button(/^Hand/).click();
    await inHand.first().click();
    await change(players, () => button('Look at your supporters').click());
    await expect(board.getByRole('group', { name: 'Supporters' })).toContainText('3 of 5');
  });

  await test.step('a click on the stack shows it, and the turn moves on in the same place', async () => {
    await button('Look at your supporters').click();
    await expect(rebels.secrets('Your supporters').getByRole('listitem')).toHaveCount(3);
    await expect(button('Train')).toHaveAttribute('aria-disabled', 'true');
    await change(players, () => button('Go to Evening').click());
    await expect(rebels.log).toContainText('You drew');
  });
});

test('the Vagabond plays a turn with their items', async ({ meet }) => {
  // Four players in WebKit on GitHub need about two minutes for this.
  test.setTimeout(180_000);
  const { loner, players } = await startGameOfFour(meet, 'Tinker');
  const { page } = loner;
  const board = page.getByRole('region', { name: 'Your board' });
  const button = (name: string | RegExp) => board.getByRole('button', { name });
  const item = (name: string) => board.getByRole('button', { name, exact: true });
  const logged = async (words: RegExp) => {
    for (const p of players) await expect(p.log).toContainText(words);
  };
  // All of the forest can be clicked, not just its letter.
  const middle = await loner.map.getByRole('button', { name: /^Forest D\b/ }).boundingBox();
  if (!middle) throw new Error('Forest D has no place on the screen');
  await change(players, () => page.mouse.click(middle.x - middle.width / 2, middle.y + middle.height / 2));
  await untilActing(loner, players, 'Stay here');
  await change(players, () => loner.clearing('Fox 6').click());
  await untilActing(loner, players);
  await loner.button('Hide the list of choices').click();

  await test.step('a torch explores the ruin, and turns face down', async () => {
    await item('Torch').click();
    await expect(page.locator('[data-held]')).toBeVisible();
    await loner.clearing('Fox 6').hover();
    await expect(page.locator('[data-tag]')).toContainText('+1 point');
    await change(players, () => loner.clearing('Fox 6').click());
    await logged(/(Eve|you) took .+ from the ruin in Fox 6/);
    await expect(item('Torch, face down')).toHaveAttribute('aria-disabled', 'true');
  });

  await test.step('an action without its item says why', async () => {
    await button(/Explore$/).hover();
    await expect(board.getByRole('tooltip').filter({ visible: true })).toContainText('torch');
  });

  await test.step('an item to pay with is chosen on the board, not picked up', async () => {
    const aid = button(/Aid$/);
    if ((await aid.getAttribute('aria-disabled')) === 'true') return; // no card that fits, or nobody here
    await aid.click();
    const question = page.getByRole('region', { name: 'Your choice, here' });
    const card = page.getByRole('region', { name: /^Your hand/ }).locator('button[aria-pressed="false"]');
    if (!(await question.isVisible())) await card.first().click();
    // With two others here.
    if (await question.getByText('to whom?').isVisible()) await question.getByRole('button').first().click();
    await expect(question).toContainText('turn face down');
    await item('Boot').first().click();
    await expect(item('Boot').first()).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-held]')).toHaveCount(0);
    await expect(question).toContainText('All chosen');
    await question.getByRole('button', { name: 'Cancel' }).click();
  });

  await test.step('a boot moves the pawn', async () => {
    await item('Boot').first().click();
    const lit = page.locator('[data-dropping][data-drop^="clearing:"]').first();
    await change(players, () => lit.click());
    await logged(/(Eve|You) moved (their|your) pawn from Fox 6 to/);
    await expect(item('Boot, face down')).toHaveCount(1);
  });

  await test.step('the turn ends in the same place, and asks first if items are left', async () => {
    const { choices } = loner;
    await button('End turn').click();
    const question = page.getByRole('region', { name: 'Your choice, here' });
    if (await question.isVisible()) {
      expect(loner.choices).toBe(choices);
      await question.getByRole('button', { name: /^End turn/ }).click();
    }
    await expect.poll(() => loner.choices).toBeGreaterThan(choices);
  });
});
