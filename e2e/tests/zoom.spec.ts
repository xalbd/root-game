import type { RoomState } from '@root/protocol';
import { expect, test } from './fixtures.ts';
import { startGameOfFour } from './play.ts';

/** Cards of every kind that is shown small. The server's answer is changed on its way, to save playing that far. */
function withCards({ view }: RoomState) {
  if (!view) return;
  view.discard = ['anvil-fox-1'];
  for (const { faction, play, summary } of view.seats) {
    play.splice(0, play.length, 'codebreakers-mouse-1');
    if (faction === 'eyrie')
      Object.assign((summary as { decree: object }).decree, {
        battle: [{ card: 'ambush-fox-1', suit: 'fox', done: false }],
      });
    if (faction === 'vagabond')
      Object.assign(summary as object, { quests: { open: ['errand-fox'], done: [] } });
  }
}

test('pointing at a small card or quest shows it whole, beside it', async ({ meet }) => {
  const { cats } = await startGameOfFour(meet);
  const { page } = cats;
  await page.routeWebSocket(/./, (socket) => {
    socket.connectToServer().onMessage((text) => {
      if (text === 'pong') return socket.send(text);
      const message = JSON.parse(String(text)) as RoomState;
      withCards(message);
      socket.send(JSON.stringify(message));
    });
  });
  await page.reload();
  const own = page.getByRole('region', { name: 'Your board' });
  const zoom = page.locator('[data-card-zoom]');
  const small = {
    'codebreakers-mouse': own.getByRole('button', { name: /^Codebreakers/ }),
    'ambush-fox': cats.seat('Bob').getByRole('button', { name: /^Battle: fox/i }),
    'errand-fox': cats.seat('Eve').getByRole('button', { name: /Read the quest$/ }),
    'anvil-fox': page.locator('[data-zone="discard"]'),
  };
  for (const [card, place] of Object.entries(small)) {
    await place.hover();
    await expect(zoom).toHaveAttribute('src', `/art/cards/${card}.webp`);
    await expect(zoom).toBeInViewport({ ratio: 1 });
    expect(
      await zoom.evaluate((x: HTMLImageElement) => x.decode().then(() => x.naturalWidth)),
    ).toBeGreaterThan(0);
    await page.mouse.move(720, 330);
    await expect(zoom).toHaveCount(0);
  }

  await small['codebreakers-mouse'].hover();
  await expect(zoom).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(zoom).toHaveCount(0);

  // One that comes up under a pointer at rest stays small until the pointer moves.
  const box = await cats.clearing('Rabbit 2').boundingBox();
  if (!box) throw new Error('no clearing');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.evaluate(
    ([left, top]) => {
      const card = document.createElement('div');
      card.dataset.reads = 'anvil-fox-1';
      card.style.cssText = `position:fixed;z-index:99;width:40px;height:40px;left:${left}px;top:${top}px`;
      document.body.append(card);
    },
    [x - 20, y - 20],
  );
  await page.waitForTimeout(600);
  await expect(zoom).toHaveCount(0);
  await page.mouse.move(x + 3, y);
  await expect(zoom).toBeVisible();
});
