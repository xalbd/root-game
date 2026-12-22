import { expect } from '@playwright/test';
import type { Person } from './person.ts';

type Meet = (name: string) => Promise<Person>;

/** Ann creates a room, Bob joins by its link, they choose their factions, and Ann starts the game. */
export async function openGame(meet: Meet, home = '/') {
  const cats = await meet('Ann');
  const birds = await meet('Bob');
  const link = await createRoom(cats, home);
  await cats.join();
  await birds.open(link);
  await birds.join();
  await cats.button('Play Marquise de Cat').click();
  await expect(cats.button('Give up Marquise de Cat')).toBeEnabled();
  await birds.button('Play Eyrie Dynasties').click();
  await cats.button('Start the game').click();
  const players = [cats, birds];
  for (const p of players) await expect(p.banner).toBeVisible();
  return { link, cats, birds, players };
}

/** A game after both sides have been set up in opposite corners. Turn order is random. */
export async function startGame(meet: Meet, home = '/') {
  const game = await openGame(meet, home);
  const { cats, birds, players } = game;
  // The keep, then a building at a time. The last one is the only one left, so nobody asks which.
  for (const [place, building] of [['Fox 1'], ['Fox 1', 'Sawmill'], ['Mouse 5', 'Workshop'], ['Rabbit 4']]) {
    await change(players, async () => {
      await cats.clearing(place as string).click();
      if (building) await cats.actions.getByRole('button', { name: building }).click();
    });
  }
  await change(players, () => birds.button(/^Despot/).click());
  const [first, second] = (await cats.turnOrder())[0] === 'Ann' ? [cats, birds] : [birds, cats];
  return { ...game, first, second };
}

/** Returns the room's link. */
export async function createRoom(host: Person, home = '/'): Promise<string> {
  await host.open(home);
  await host.button('Create a room').click();
  await host.page.waitForURL(/\/r\/[A-Z]{6}$/);
  return host.page.url();
}

export async function watch(person: Person, link: string) {
  await person.open(link);
  await person.button('Just watch').click();
  await expect(person.banner).toBeVisible();
}

/** Do one thing that changes the game, and wait until everyone sees it. */
export async function change(everyone: Person[], action: () => Promise<void>) {
  const before = Math.max(...everyone.map((p) => p.version));
  await action();
  const shown = async () => Math.min(...(await Promise.all(everyone.map((p) => p.shownVersion()))));
  await expect.poll(shown).toBeGreaterThan(before);
}

/** Both players know whose turn it is only from what they see. */
export async function whoDecides(players: Person[]): Promise<Person> {
  let asked: boolean[] = [];
  await expect(async () => {
    asked = await Promise.all(players.map((p) => p.mustDecide()));
    expect(asked.filter(Boolean), 'one player must decide').toHaveLength(1);
  }).toPass();
  return players[asked.indexOf(true)] as Person;
}

/** What to press, best first. Anything else, such as a place or a card, comes in the middle and is left to chance. */
const TASTE: [RegExp, number][] = [
  [/^Play Ambush!/, 0],
  [/^(End the March|Add no more)$/, 1],
  [/^Sawmill$/, 2],
  [/^Craft/, 3],
  [/^Build/, 4],
  [/extra action/i, 5],
  [/^Overwork/, 6],
  [/^Recruit/, 7],
  [/^Battle/, 8],
  [/^March$/, 9],
  [/^(End turn|End Daylight|Resolve the Decree|Continue)$/, 20],
  [/turmoil/, 30],
];
const taste = (name: string) => TASTE.find(([words]) => words.test(name))?.[1] ?? 10;
const MAX_CLICKS = 20;

/** Make one choice by pressing buttons, whatever is being asked, without knowing the rules. */
export async function choose(player: Person) {
  const { actions, choices } = player;
  for (let click = 0; click < MAX_CLICKS && player.choices === choices; click++) {
    let names: string[] = [];
    await expect(async () => {
      names = await actions.getByRole('button').evaluateAll((buttons) =>
        buttons
          .filter((b) => !b.matches(':disabled, [aria-pressed=true]'))
          .map((b) => b.getAttribute('aria-label') ?? b.textContent ?? '')
          .filter((name) => !/^(Undo|Ask to undo|Back|Cancel|Fewer: .*)$/.test(name)),
      );
      expect(names.length > 0 || player.choices > choices).toBe(true);
    }).toPass();
    if (player.choices > choices) return;
    const best = Math.min(...names.map(taste));
    const good = names.filter((name) => taste(name) === best);
    const name = good[Math.floor(Math.random() * good.length)] as string;
    await actions.getByRole('button', { name, exact: true }).and(actions.locator(':enabled')).first().click();
  }
}

/** Let them play on until it is this player's turn, in their Daylight. */
export async function untilActing(player: Person, players: Person[]) {
  for (;;) {
    const next = await whoDecides(players);
    if (next === player && (await player.button('End turn').isVisible())) return;
    await change(players, () => choose(next));
  }
}

/** The Marquise goes to where the Eyrie are, unless some of them are here already, and attacks. */
export async function attack(cats: Person, birds: Person, players: Person[]) {
  const battle = cats.button(/^Battle/);
  if (await battle.isDisabled()) {
    const map = cats.page.getByRole('group', { name: 'Map' });
    const theirs = map.getByRole('button', { name: new RegExp(`${birds.name}: \\d+ warrior`) });
    for (let i = 0; i < (await theirs.count()); i++) {
      await theirs.nth(i).click();
      if (await cats.button('March to here').isVisible()) break;
      await cats.button('Cancel').click();
    }
    await change(players, async () => {
      await cats.button('March to here').click();
      await choose(cats);
    });
    if (await cats.button('End the March').isVisible()) {
      await change(players, () => cats.button('End the March').click());
    }
  }
  await expect(battle).toBeEnabled();
  await change(players, async () => {
    await battle.click();
    await choose(cats);
  });
}
