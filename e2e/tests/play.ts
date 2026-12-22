import { expect } from '@playwright/test';
import type { Person } from './person.ts';

type Meet = (name: string) => Promise<Person>;

/** Ann creates a room, Bob joins by its link, and Ann starts the game. Turn order is random. */
export async function startGame(meet: Meet, home = '/') {
  const ann = await meet('Ann');
  const bob = await meet('Bob');
  const link = await createRoom(ann, home);
  await ann.join();
  await bob.open(link);
  await bob.join();
  await ann.button('Start the game').click();
  for (const p of [ann, bob]) await expect(p.banner).toBeVisible();
  const [first, second] = (await ann.turnOrder())[0] === 'Ann' ? [ann, bob] : [bob, ann];
  return { link, first, second, players: [ann, bob] };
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
  const lines = () => Promise.all(everyone.map((p) => p.logLines()));
  const [before = 0] = await lines();
  await action();
  await expect
    .poll(async () => {
      const [first = 0, ...others] = await lines();
      return first > before && others.every((n) => n === first);
    })
    .toBe(true);
}

export async function attackInTheMiddle(attacker: Person, defender: Person) {
  await attacker.clearing('Middle').click();
  await attacker.button('Battle here').click();
  await attacker.button(`Battle ${defender.name} in Middle (mouse)`).click();
}

/** Both players know whose turn it is only from what they see. */
export async function whoDecides(players: Person[]): Promise<Person> {
  const asked = await Promise.all(players.map((p) => p.mustDecide()));
  expect(asked.filter(Boolean), 'one player must decide').toHaveLength(1);
  return players[asked.indexOf(true)] as Person;
}
