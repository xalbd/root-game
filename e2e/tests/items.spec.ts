import type { RoomState } from '@root/protocol';
import { expect, test } from './fixtures.ts';
import { startGameOfFour } from './play.ts';

const KINDS = ['boot', 'sword', 'torch', 'hammer', 'crossbow', 'boot', 'tea', 'sword', 'coins', 'bag'];

/** The server's answer is changed on its way, because getting this many items takes a whole game. */
test("all of the Vagabond's items are in sight, on their board and on the others' screens", async ({
  meet,
}) => {
  const { loner, cats } = await startGameOfFour(meet);
  let [whole, damaged] = [0, 0];
  for (const { page } of [loner, cats]) {
    await page.routeWebSocket(/./, (socket) => {
      socket.connectToServer().onMessage((text) => {
        const message = JSON.parse(String(text)) as RoomState;
        const seat = message.view?.seats.find((s) => s.faction === 'vagabond');
        if (seat) {
          seat.items = Array.from({ length: whole + damaged }, (_, i) => ({
            id: `item${i}`,
            item: KINDS[i % KINDS.length] as (typeof seat.items)[number]['item'],
            exhausted: i % 3 === 1,
            damaged: i >= whole,
          }));
        }
        socket.send(JSON.stringify(message));
      });
    });
  }
  for ([whole, damaged] of [
    [4, 1],
    [5, 3],
    [10, 6],
    [4, 8],
  ] as const) {
    for (const p of [loner, cats]) {
      await p.page.reload();
      await expect(p.banner).toBeVisible();
      if (p === cats)
        await p
          .seat('Eve')
          .getByRole('button', { name: /open everything$/ })
          .click();
      const board = p === cats ? p.page.getByRole('region', { name: "Eve's board" }) : p.page;
      for (const name of ['Satchel', 'Damaged']) {
        const list = board.getByRole('group', { name, exact: true }).getByRole('list');
        await expect(list).toBeVisible();
        const over = await list.evaluate((x) => x.scrollHeight - x.clientHeight);
        expect(over, `${name} with ${whole} and ${damaged} damaged`).toBe(0);
      }
    }
  }
});
