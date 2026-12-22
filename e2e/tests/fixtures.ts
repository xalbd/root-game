import { type BrowserContextOptions, test as base, expect } from '@playwright/test';
import { Person } from './person.ts';
import { expectSecretsKept, expectTokensPrivate } from './secrets.ts';

export { expect };

interface Fixtures {
  /** Everyone in the test, each with a browser profile of their own. */
  people: Person[];
  /** Someone new arrives. They have no tab open yet. */
  meet: (name: string, options?: BrowserContextOptions) => Promise<Person>;
}

export const test = base.extend<Fixtures>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the names of the fixtures from this pattern
  people: async ({}, use) => {
    const people: Person[] = [];
    await use(people);
    for (const { name, problems, connections } of people) {
      const story = [`what went wrong for ${name}`, ...connections.slice(-20)].join('\n');
      expect(problems, story).toEqual([]);
    }
    expectSecretsKept(people);
    expectTokensPrivate(people);
  },
  meet: async ({ browser, people }, use) => {
    await use(async (name, options) => {
      const context = await browser.newContext(options);
      // Most tests play through the list of buttons, which is closed for a new player.
      await context.addInitScript(() => {
        // A tab that is still empty has no storage.
        if (location.origin === 'null' || localStorage.getItem('root:all-choices')) return;
        localStorage.setItem('root:all-choices', 'open');
      });
      const person = new Person(name, context);
      people.push(person);
      return person;
    });
    await Promise.all(people.map((p) => p.context.close()));
  },
});
