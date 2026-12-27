import { devices, type Locator } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { change, choose, startGame, untilActing } from './play.ts';

const { defaultBrowserType: _, ...phone } = devices['iPhone 13'];

type Point = [x: number, y: number];

test('on a phone the scores, the map and the question are on one screen', async ({ meet }) => {
  const { cats, birds, players } = await startGame((name) => meet(name, name === 'Ann' ? phone : {}));
  await untilActing(cats, players);
  const { page } = cats;
  const map = page.getByRole('region', { name: 'Map' });
  const tab = (name: string | RegExp) =>
    page.getByRole('navigation', { name: 'Below the map' }).getByRole('button', { name });
  const isInView = { ratio: 1 };

  await expect(cats.banner).toBeInViewport(isInView);
  await expect(page.getByRole('list', { name: 'Scores' })).toBeInViewport(isInView);
  await expect(map).toBeInViewport(isInView);
  await expect(cats.button(/^Recruit/)).toBeInViewport(isInView);
  const size = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
  expect(size[0]).toBe(size[1]);

  await tab(/^Cards/).tap();
  await expect(cats.hand).toBeInViewport(isInView);
  await expect(map).toBeInViewport(isInView);
  await tab('Players').tap();
  await expect(cats.seat('Bob')).toBeVisible();
  await tab('Room').tap();
  await expect(cats.button('Options')).toBeInViewport(isInView);
  // A second time makes room for the map.
  const before = (await map.boundingBox())?.height ?? 0;
  await tab('Room').tap();
  await expect.poll(async () => (await map.boundingBox())?.height ?? 0).toBeGreaterThan(before);

  await page.getByRole('button', { name: /^Bob, / }).tap();
  await expect(page.getByRole('heading', { name: 'Decree' }).last()).toBeInViewport();
  await cats.button('Close').tap();

  // Choosing on the map brings the question back.
  await cats.clearing('Rabbit 9').tap();
  await cats.actions.getByRole('button', { name: /^March from here/ }).tap();
  await change(players, () => cats.clearing('Fox 10').tap());
  await expect(birds.log).toContainText(/Ann moved 1 warrior from Rabbit 9 to Fox 10/);
});

test('on a phone places are chosen on the map, which two fingers enlarge', async ({ meet }) => {
  const { cats, birds, players } = await startGame((name) => meet(name, name === 'Ann' ? phone : {}));
  await untilActing(cats, players);
  const { page } = cats;
  await cats.button('Hide the list of choices').tap();

  // A finger easily misses the warriors and taps their clearing.
  await cats.clearing('Mouse 5').tap();
  await expect(cats.actions).toContainText('Tap a place with a violet edge on the map.');
  await change(players, () => cats.clearing('Fox 6').tap());
  await expect(birds.log).toContainText(/Ann moved 1 warrior from Mouse 5 to Fox 6/);
  await change(players, () => cats.button('End the March').tap());

  await cats.actions.getByRole('button', { name: /^March/ }).tap();
  // The places are on the map only, and all of it is in sight.
  await expect(cats.actions).toContainText('Tap a place with a violet edge on the map.');
  await expect(cats.actions.getByRole('button', { name: /^Rabbit 9/ })).toHaveCount(0);
  await expect(cats.clearing('Rabbit 9')).toBeInViewport({ ratio: 1 });

  const width = async () => (await cats.map.boundingBox())?.width ?? 0;
  const whole = await width();
  const place = await cats.clearing('Rabbit 9').boundingBox();
  if (!place) throw new Error('no clearing');
  const [x, y] = [place.x + place.width / 2, place.y + place.height / 2];
  const touch = await page.context().newCDPSession(page);
  const fingers = (type: 'touchStart' | 'touchMove', apart: number) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [
        { x: x - apart / 2 + 20, y, id: 0 },
        { x: x + apart / 2 + 20, y, id: 1 },
      ],
    });
  await fingers('touchStart', 30);
  for (const apart of [40, 50, 60]) await fingers('touchMove', apart);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(width).toBeGreaterThan(whole * 1.8);
  // What was between the fingers still is, and can be tapped there.
  await page.touchscreen.tap(x, y);
  await expect(cats.actions).toContainText(/March from Rabbit 9|Where to/);
  // Everywhere they can go is in sight.
  await expect(cats.clearing('Fox 10')).toBeInViewport({ ratio: 1 });
  await change(players, () => cats.clearing('Fox 10').tap());
  await expect(birds.log).toContainText(/Ann moved 1 warrior from Rabbit 9 to Fox 10/);

  const enlarge = page.getByRole('button', { name: 'Enlarge the map' });
  await enlarge.tap();
  await expect(enlarge).toHaveAttribute('aria-pressed', /true|false/);
  if ((await enlarge.getAttribute('aria-pressed')) === 'true') await enlarge.tap();
  await expect.poll(width).toBeCloseTo(whole, -1);
});

test('on a phone on its side nothing covers the tabs', async ({ meet }) => {
  const { cats, players } = await startGame((name) =>
    meet(name, name === 'Ann' ? { ...phone, viewport: { width: 750, height: 342 } } : {}),
  );
  await untilActing(cats, players);
  const tabs = cats.page.getByRole('navigation', { name: 'Below the map' }).getByRole('button');
  for (const tab of await tabs.all()) {
    await tab.tap();
    for (const other of await tabs.all()) await other.tap({ trial: true });
  }
});

test('on a phone whole faction boards can be read, and your own be played on', async ({ meet }) => {
  const { cats, birds, players } = await startGame((name) => meet(name, name === 'Ann' ? phone : {}));
  await untilActing(cats, players);
  const { page } = cats;
  const map = page.getByRole('region', { name: 'Map' });
  const top = async () => (await map.boundingBox())?.y;
  const before = await top();

  await page.getByRole('button', { name: /^Bob, / }).tap();
  const theirs = page.getByRole('region', { name: "Bob's board" });
  await expect(theirs).toBeInViewport({ ratio: 0.4 });
  await theirs.getByText('Evening').first().scrollIntoViewIfNeeded();
  await expect(theirs.getByText('Evening').first()).toBeInViewport({ ratio: 1 });
  await cats.button('Close').tap();

  await page.getByRole('button', { name: 'Board', exact: true }).tap();
  const own = page.getByRole('region', { name: 'Your board' });
  await change(players, () => own.getByRole('button', { name: 'Recruit', exact: true }).tap());
  await expect(birds.log).toContainText(/Turn 1.*Ann placed 1 warrior in/s);
  await untilActing(cats, players);

  // The map stays where it is while somebody else plays.
  await cats.button('End turn').tap();
  // They have actions left.
  await expect(cats.actions).toContainText('End turn?');
  await change(players, () => cats.button('End turn').tap());
  await expect(cats.banner).toContainText('Waiting on Bob');
  expect(await top()).toBeCloseTo(before ?? 0, 0);
});

test('on a phone a finger drags warriors, and moves an enlarged map', async ({ meet }) => {
  const { cats, birds, players } = await startGame((name) => meet(name, name === 'Ann' ? phone : {}));
  await untilActing(cats, players);
  const { page } = cats;
  const touch = await page.context().newCDPSession(page);
  const drag = async ([x, y]: Point, [toX, toY]: Point, meanwhile = async () => {}) => {
    const at = (n: number) => [{ x: x + (toX - x) * n, y: y + (toY - y) * n }];
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    await meanwhile();
    for (let i = 1; i <= 8; i++)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 8) });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const middle = async (what: Locator): Promise<Point> => {
    const box = await what.boundingBox();
    if (!box) throw new Error('not on the screen');
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const warrior = page.locator('[data-grab^="warrior:"][data-from="clearing:c5"]');
  await change(players, async () => drag(await middle(warrior), await middle(cats.clearing('Fox 6'))));
  await expect(birds.log).toContainText(/Ann moved 1 warrior from Mouse 5 to Fox 6/);
  await untilActing(cats, players);

  await page.getByRole('button', { name: 'Enlarge the map' }).tap();
  const before = await middle(cats.map);
  const choices = cats.choices;
  const free = await page.evaluate((): Point => {
    const map = document.querySelector('[data-map]')?.getBoundingClientRect() as DOMRect;
    for (let y = map.top + 60; y < map.bottom - 60; y += 10)
      for (let x = map.left + 90; x < map.right - 90; x += 10)
        if (!document.elementFromPoint(x, y)?.closest('[data-grab]')) return [x, y];
    throw new Error('pieces everywhere');
  });
  // What happened to the finger, if the map doesn't follow it.
  await page.evaluate(() => {
    const told: string[] = [];
    Object.assign(window, { told });
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointercancel', 'scroll'])
      document.addEventListener(
        type,
        (e) => {
          const frame = document.querySelector('[data-map] > div');
          const on = e.target instanceof Element ? e.target.outerHTML.slice(0, 80) : 'the page';
          told.push(`${type} ${frame?.scrollLeft} of ${frame?.scrollWidth} on ${on}`);
        },
        true,
      );
  });
  // What is under the finger may be drawn anew meanwhile, as when somebody builds there.
  await drag(free, [free[0] + 50, free[1] + 30], () =>
    page.evaluate(([x, y]) => {
      const old = document.elementFromPoint(x, y);
      const copy = old?.cloneNode(true) as Element;
      old?.replaceWith(copy);
      // React still needs its own.
      addEventListener('touchend', () => copy.replaceWith(old as Element), { once: true });
    }, free),
  );
  const after = await middle(cats.map);
  const told = await page.evaluate(() => (window as unknown as { told: string[] }).told.join('\n'));
  expect(after[0] - before[0], `from ${free}\n${told}`).toBeCloseTo(50, 0);
  expect(after[1] - before[1]).toBeCloseTo(30, 0);
  expect(cats.choices).toBe(choices);
});

test('on a phone your turn begins with a way to see what the others did', async ({ meet }) => {
  const { cats, birds, players } = await startGame((name) => meet(name, name === 'Ann' ? phone : {}));
  await untilActing(cats, players);
  await cats.button('End turn').tap();
  await change(players, () => cats.button('End turn').tap());
  // Until the Eyrie have played.
  while (!(await cats.mustDecide())) {
    await change(players, async () => choose((await birds.mustDecide()) ? birds : cats, true));
  }
  await untilActing(cats, players);
  await expect(cats.button('Since your last turn')).toBeInViewport({ ratio: 1 });
  await cats.button('Since your last turn').tap();
  const recap = cats.page.getByRole('region', { name: 'Since your last turn' });
  await expect(recap).toContainText('Bob');
  await expect(recap.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
});
