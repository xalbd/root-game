import { expect, test } from './fixtures.ts';
import { change, choose, startGame, untilActing, whoDecides } from './play.ts';

/** Stands in for the browser's own notifications, which a test can't see. There before the page asks about them. */
function pretendToNotify() {
  const told: string[] = [];
  class Fake {
    static permission = 'granted';
    static requestPermission = async () => 'granted';
    constructor(title: string) {
      told.push(title);
    }
    close() {}
  }
  Object.assign(window, { Notification: Fake, told });
}

test('when your turn comes, you see what the others did, and are told if you were elsewhere', async ({
  meet,
}) => {
  const { cats, players } = await startGame(async (name) => {
    const person = await meet(name);
    if (name === 'Ann') await person.context.addInitScript(pretendToNotify);
    return person;
  });
  await untilActing(cats, players);
  await cats.button('Options').click();
  await cats.button('Turn on').click();
  await expect(cats.button('Turn off')).toBeVisible();
  await cats.page.keyboard.press('Escape');
  await cats.page.evaluate(() => Object.defineProperty(document, 'hidden', { get: () => true }));

  const recap = cats.page.getByRole('region', { name: /your (first|last) turn$/ });
  const close = async () => {
    if (await recap.isVisible()) await recap.getByRole('button', { name: 'Close' }).click();
  };
  await close();
  await expect(recap).toHaveCount(0);
  const turn = await cats.banner.getByText(/^Turn \d+/).innerText();
  // Until the Marquise's next turn.
  for (;;) {
    const next = await whoDecides(players);
    const isTheirs = await cats.banner.getByRole('heading', { name: 'Your turn', exact: true }).isVisible();
    if (next === cats && isTheirs && (await cats.banner.getByText(/^Turn \d+/).innerText()) !== turn) break;
    await change(players, () => choose(next));
  }
  // The list of choices needs the room.
  await expect(recap).toBeHidden();
  await cats.button('Hide the list of choices').click();
  await expect(recap).toContainText(/Bob, (no points|0 points in all|[+−]\d+ points?)/);
  // A line about places lights them on the map.
  const place = recap.getByText(/^(Moved to|Placed .* in|Attacked .* in) /).first();
  if (await place.isVisible()) {
    await place.hover();
    await expect(cats.page.locator('[data-deed]').first()).toBeAttached();
  }
  expect(await cats.page.evaluate(() => (window as unknown as { told: string[] }).told)).toContain(
    'Your turn',
  );
  await close();
  await expect(recap).toHaveCount(0);
});
