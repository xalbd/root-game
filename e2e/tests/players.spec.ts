import type { RoomState } from '@root/protocol';
import { expect, test } from './fixtures.ts';
import { startGame, startGameOfFour } from './play.ts';

/** What a long game leads to. The server's answer is changed on its way, because playing that far takes minutes. */
function late(message: RoomState) {
  const seats = message.view?.seats ?? [];
  const eyrie = seats.find((s) => s.faction === 'eyrie');
  for (const seat of seats) {
    // Everyone's board says how they may win.
    if (seat === eyrie) seat.victory = { type: 'dominance', card: 'dominance-fox-1', suit: 'fox' };
    else if (seat.faction === 'vagabond' && eyrie)
      seat.victory = { type: 'coalition', card: 'dominance-mouse-1', with: eyrie.seat };
    else seat.score = 27;
    seat.play = ['armorers-bird-1', 'tax-collector-fox-1'];
    if (seat.faction === 'alliance')
      seat.play.push('cobbler-rabbit-1', 'command-warren-rabbit-1', 'codebreakers-mouse-1');
    seat.crafting = { fox: 2, rabbit: 1, mouse: 2 };
    const kinds =
      seat.faction === 'vagabond'
        ? (['boot', 'boot', 'sword', 'torch', 'tea', 'hammer', 'crossbow', 'bag'] as const)
        : seat.faction === 'alliance'
          ? (['boot', 'coins', 'boot', 'bag', 'crossbow', 'bag', 'hammer', 'tea', 'sword'] as const)
          : (['boot', 'coins'] as const);
    if (seat.faction === 'vagabond') {
      Object.assign(seat.summary as object, {
        quests: { open: ['errand-fox', 'escort-mouse', 'guard-duty-rabbit'], done: ['errand-rabbit'] },
        itemLimit: 10,
      });
    }
    if (seat.faction === 'eyrie') {
      const suits = ['bird', 'bird', 'fox', 'fox', 'mouse', 'rabbit'];
      const { decree } = seat.summary as { decree: Record<string, unknown> };
      decree.move = suits.map((suit, i) => ({ card: `ambush-${suit}-1`, suit, done: i === 0 }));
    }
    if (seat.faction === 'marquise') Object.assign(seat.summary as object, { turn: { actionsLeft: 2 } });
    seat.supply.warrior = 12;
    seat.items = kinds.map((item, i) => ({ id: `item${i}`, item, exhausted: i > 5, damaged: i === 3 }));
  }
}

test('late in a game, the numbers of every other player are in sight', async ({ meet }) => {
  const { players } = await startGameOfFour(meet);
  for (const { page, banner, name } of players) {
    await page.routeWebSocket(/./, (socket) => {
      socket.connectToServer().onMessage((text) => {
        if (text === 'pong') return socket.send(text);
        const message = JSON.parse(String(text)) as RoomState;
        late(message);
        socket.send(JSON.stringify(message));
      });
    });
    await page.reload();
    await expect(banner).toBeVisible();
    const list = page.locator('[data-part="players"]');
    await expect(list.getByRole('list', { name: 'Crafted' })).toHaveCount(3);
    await page.evaluate(() => document.fonts.ready);
    // On a laptop, long names of crafted cards are cut short, but nobody is out of sight.
    for (const [width, height] of [
      [1280, 720],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      const over = () => list.evaluate((x) => x.scrollHeight - x.clientHeight);
      await expect.poll(over, `cut off for ${name} at ${width} by ${height}`).toBe(0);
    }
    // Nor is anything beside its edge.
    const wide = await list
      .getByRole('list', { name: 'Crafted' })
      .evaluateAll((all) => all.map((x) => x.scrollWidth - x.clientWidth));
    expect(Math.max(...wide), `too wide for ${name}`).toBeLessThanOrEqual(1);
    if (name !== 'Bob') await expect(page.getByTitle('2 bird, 1 done')).toBeInViewport({ ratio: 1 });
    // On a player's own board, crafted cards are not under what else they crafted.
    const own = page.getByRole('region', { name: 'Your board' });
    await expect(own.getByRole('button', { name: /^Armorers/ })).toBeInViewport({ ratio: 1 });
  }
});

test('the whole board of another player covers nothing beside the map', async ({ meet }) => {
  const { cats } = await startGame(meet);
  const { page } = cats;
  await cats.openBoard('Bob');
  const board = page.getByRole('region', { name: "Bob's board" });
  await expect(board).toBeVisible();
  for (const [width, height] of [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    const beyond = () =>
      board.evaluate((x) => {
        const [mine, map] = [x, document.querySelector('[data-map]') as Element].map((e) =>
          e.getBoundingClientRect(),
        ) as [DOMRect, DOMRect];
        return Math.max(
          map.left - mine.left,
          mine.right - map.right,
          map.top - mine.top,
          mine.bottom - map.bottom,
        );
      });
    await expect.poll(beyond, `at ${width} by ${height}`).toBeLessThanOrEqual(1);
  }
});
