import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { change, choose, startGame, untilActing, whoDecides } from './play.ts';

/** Remembers every piece that is seen on its way, because each is gone again in a moment. */
const watchMotions = (page: Page) =>
  page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seenMotions: seen });
    document.addEventListener('animationend', (e) => {
      if (/^(move|arrive|leave)$/.test(e.animationName) && e.elapsedTime > 0.3) seen.push(e.animationName);
    });
  });
const motions = (page: Page) =>
  page.evaluate(() => (window as unknown as { seenMotions: string[] }).seenMotions);

test('others see pieces on their way, but not who asked for less motion', async ({ meet }) => {
  const { cats, birds, players } = await startGame(meet);
  await untilActing(cats, players);
  await expect(birds.page.locator('.motion-arrive')).toHaveCount(0);
  await cats.page.emulateMedia({ reducedMotion: 'reduce' });
  for (const p of players) await watchMotions(p.page);

  await change(players, () => cats.button(/^Recruit/).click());
  await expect.poll(() => motions(birds.page)).toEqual(['arrive']);
  await change(players, async () => {
    await cats.clearing('Mouse 5').click();
    await cats.clearing('Rabbit 9').click();
  });
  await expect.poll(() => motions(birds.page)).toEqual(['arrive', 'move']);
  expect(await motions(cats.page)).toEqual([]);
  // The picture underneath was right all along.
  await expect(birds.clearing('Rabbit 9')).toHaveAccessibleName(/Ann: 2 warriors/);
});

test('a card that someone draws shows the others only its back', async ({ meet }) => {
  const { cats, birds, players } = await startGame(meet);
  await untilActing(cats, players);
  for (const { page } of players) {
    await page.evaluate(() => {
      const seen: string[] = [];
      Object.assign(window, { seenMotions: seen });
      new MutationObserver((changes) => {
        for (const node of changes.flatMap((c) => [...c.addedNodes]))
          if (node instanceof HTMLElement && node.dataset.flying) seen.push(node.dataset.flying);
      }).observe(document.body, { childList: true, subtree: true });
    });
  }
  const drawn = cats.log.getByText(/^You drew .*Only you see which|^Ann drew .*Only you see which/);
  while ((await drawn.count()) === 0) {
    const next = await whoDecides(players);
    await change(players, () => choose(next));
  }
  await expect.poll(async () => (await motions(birds.page)).at(-1)).toBe('hidden');
  // Their own motion can begin a moment after the log has it.
  const name = ((await drawn.last().textContent()) ?? '').replace(/^(You|Ann) drew (.*?) \(.*$/, '$2');
  const slug = name
    .toLowerCase()
    .replace(/[^a-z -]/g, '')
    .replaceAll(' ', '-');
  // The one in their hand: there are several of most cards, and another could have been played openly.
  const own = cats.states.at(-1)?.view?.hand.findLast((card) => card.startsWith(slug)) ?? '';
  expect(own).not.toBe('');
  await expect.poll(() => motions(cats.page)).toContain(own);
  expect(await motions(birds.page)).not.toContain(own);
  // Not the page: a name in its log leads to a picture, which another copy of the card shares.
  expect(birds.received.join()).not.toContain(own);
});
