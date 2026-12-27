import { expect } from '@playwright/test';
import type { Person } from './person.ts';

type Meet = (name: string) => Promise<Person>;

/** Ann creates a room, the others join by its link, they choose their factions, and Ann starts the game. */
export async function openRoom(
  meet: Meet,
  home: string,
  factions: Record<string, string>,
  {
    map,
    deck,
    landmark,
    hirelings,
  }: { map?: string; deck?: string; landmark?: string; hirelings?: string[] } = {},
) {
  const players: Person[] = [];
  let link = '';
  for (const [name, faction] of Object.entries(factions)) {
    const player = await meet(name);
    if (players.length === 0) link = await createRoom(player, home);
    else await player.open(link);
    await player.join();
    if (players.length === 0) await allowAnyFaction(player);
    await player.button(`Play ${faction}`).click();
    await expect(player.button(`Give up ${faction}`)).toBeEnabled();
    players.push(player);
  }
  if (map) await chooseMap(players[0] as Person, map);
  if (deck) await chooseDeck(players[0] as Person, deck);
  if (landmark) await chooseLandmark(players[0] as Person, landmark);
  if (hirelings) await chooseHirelings(players[0] as Person, hirelings);
  await (players[0] as Person).button('Start the game').click();
  for (const p of players) await expect(p.banner).toBeVisible();
  return { link, players };
}

async function chooseMap(player: Person, map: string) {
  await player.button('Change map').click();
  await player.button(`Play on the ${map} map`).click();
  await expect(player.page.getByRole('heading', { name: `${map} map` })).toBeVisible();
}

async function chooseDeck(player: Person, deck: string) {
  await player.button('Change deck').click();
  await player.button(`Play with the ${deck} deck`).click();
  await expect(player.page.getByRole('heading', { name: `${deck} deck` })).toBeVisible();
}

/** Exactly these three. */
async function chooseHirelings(player: Person, hirelings: string[]) {
  await player.button('Change hirelings').click();
  const sheet = player.page.getByRole('dialog', { name: 'Hirelings' });
  await sheet.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(sheet.getByRole('checkbox').first()).toBeVisible();
  for (const box of await sheet.getByRole('checkbox').all()) {
    const name = (await box.getAttribute('aria-label'))?.replace(' can be dealt', '') ?? '';
    if (hirelings.includes(name)) continue;
    await expect(box).toBeEnabled();
    await box.click();
    await expect(box).not.toBeChecked();
  }
  await player.page.keyboard.press('Escape');
  await expect(player.page.getByRole('heading', { name: '3 hirelings' })).toBeVisible();
}

/** One landmark, and it has to be this one. */
async function chooseLandmark(player: Person, landmark: string) {
  await player.button('Change landmarks').click();
  const sheet = player.page.getByRole('dialog', { name: 'Landmarks' });
  await sheet.getByRole('button', { name: 'One', exact: true }).click();
  for (const box of await sheet.getByRole('checkbox').all()) {
    if ((await box.getAttribute('aria-label')) === `${landmark} can be dealt`) continue;
    await expect(box).toBeEnabled();
    await box.click();
    await expect(box).not.toBeChecked();
  }
  await player.page.keyboard.press('Escape');
  await expect(player.page.getByRole('heading', { name: '1 landmark' })).toBeVisible();
}

export async function openGame(meet: Meet, home = '/') {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties' };
  const { link, players } = await openRoom(meet, home, factions);
  const [cats, birds] = players as [Person, Person];
  return { link, cats, birds, players };
}

/** A game after both sides have been set up in opposite corners. Turn order is random. */
export async function startGame(meet: Meet, home = '/') {
  const game = await openGame(meet, home);
  const { cats, birds, players } = game;
  await setUpSides(cats, birds, players);
  const [first, second] = (await cats.turnOrder())[0] === 'Ann' ? [cats, birds] : [birds, cats];
  return { ...game, first, second };
}

/** The same with Dot as the Alliance, who have nothing to set up. */
export async function startGameOfThree(meet: Meet) {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties', Dot: 'Woodland Alliance' };
  const { players } = await openRoom(meet, '/', factions);
  const [cats, birds, rebels] = players as [Person, Person, Person];
  await setUpSides(cats, birds, players);
  return { cats, birds, rebels, players };
}

/** All four factions, with Eve as the Vagabond. */
export async function startGameOfFour(meet: Meet, character = 'Thief') {
  const { players } = await openRoom(meet, '/', {
    Ann: 'Marquise de Cat',
    Bob: 'Eyrie Dynasties',
    Dot: 'Woodland Alliance',
    Eve: 'Vagabond',
  });
  const [cats, birds, rebels, loner] = players as [Person, Person, Person, Person];
  await setUpSides(cats, birds, players);
  await change(players, () => loner.button(new RegExp(`^${character}`)).click());
  return { cats, birds, rebels, loner, players };
}

/** The Marquise and the Eyrie with Lia as the Lizard Cult, who start in Rabbit 9 with rabbits as the Outcast. */
export async function startGameWithCult(meet: Meet) {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties', Lia: 'Lizard Cult' };
  const { players } = await openRoom(meet, '/', factions);
  const [cats, birds, lizards] = players as [Person, Person, Person];
  await setUpSides(cats, birds, players);
  await change(players, () => lizards.clearing('Rabbit 9').click());
  await change(players, () => lizards.button('Rabbits').click());
  return { cats, birds, lizards, players };
}

/** The Marquise and the Eyrie with Rio as the Riverfolk, who start in Mouse 11 and ask 1 for everything. */
export async function startGameWithRiverfolk(meet: Meet) {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties', Rio: 'Riverfolk Company' };
  const { players } = await openRoom(meet, '/', factions);
  const [cats, birds, otters] = players as [Person, Person, Person];
  await setUpSides(cats, birds, players);
  for (let i = 0; i < 4; i++) await change(players, () => otters.clearing('Mouse 11').click());
  for (const service of ['Hand Card', 'Riverboats', 'Mercenaries'])
    await change(players, () => otters.button(`${service}: cost 1`).click());
  await change(players, () => otters.button('Keep these costs').click());
  return { cats, birds, otters, players };
}

/** The Marquise and the Eyrie with Mo as the Underground Duchy, who start in Rabbit 9. */
export async function startGameWithDuchy(meet: Meet) {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties', Mo: 'Underground Duchy' };
  const { players } = await openRoom(meet, '/', factions);
  const [cats, birds, moles] = players as [Person, Person, Person];
  await setUpSides(cats, birds, players);
  await change(players, () => moles.clearing('Rabbit 9').click());
  return { cats, birds, moles, players };
}

export async function startGameWithCorvids(meet: Meet) {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties', Cora: 'Corvid Conspiracy' };
  const { players } = await openRoom(meet, '/', factions);
  const [cats, birds, crows] = players as [Person, Person, Person];
  await setUpSides(cats, birds, players);
  for (const place of ['Fox 6', 'Mouse 7', 'Rabbit 2'])
    await change(players, () => crows.clearing(place).click());
  return { cats, birds, crows, players };
}

/** The Marquise and the Eyrie with Rex as the Lord of the Hundreds, whose warlord starts in Rabbit 9. */
export async function startGameWithHundreds(meet: Meet) {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties', Rex: 'Lord of the Hundreds' };
  const { players } = await openRoom(meet, '/', factions);
  const [cats, birds, rats] = players as [Person, Person, Person];
  await setUpSides(cats, birds, players);
  await change(players, () => rats.clearing('Rabbit 9').click());
  return { cats, birds, rats, players };
}

/** The Marquise and the Eyrie with Kai as the Keepers in Iron, who start in Rabbit 9 and Mouse 5. */
export async function startGameWithKeepers(meet: Meet) {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties', Kai: 'Keepers in Iron' };
  const { players } = await openRoom(meet, '/', factions);
  const [cats, birds, badgers] = players as [Person, Person, Person];
  await setUpSides(cats, birds, players);
  for (const place of ['Rabbit 9', 'Mouse 5']) await change(players, () => badgers.clearing(place).click());
  return { cats, birds, badgers, players };
}

/** The Marquise and the Eyrie with Tia as the Twilight Council, who start in Rabbit 9 and Mouse 5. */
export async function startGameWithCouncil(meet: Meet) {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties', Tia: 'Twilight Council' };
  const { players } = await openRoom(meet, '/', factions);
  const [cats, birds, bats] = players as [Person, Person, Person];
  await setUpSides(cats, birds, players);
  for (const place of ['Rabbit 9', 'Mouse 5']) await change(players, () => bats.clearing(place).click());
  return { cats, birds, bats, players };
}

/** The Marquise and the Eyrie with Fern as the Lilypad Diaspora, who start in Rabbit 9. */
export async function startGameWithDiaspora(meet: Meet) {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties', Fern: 'Lilypad Diaspora' };
  const { players } = await openRoom(meet, '/', factions);
  const [cats, birds, frogs] = players as [Person, Person, Person];
  await setUpSides(cats, birds, players);
  await change(players, () => frogs.clearing('Rabbit 9').click());
  return { cats, birds, frogs, players };
}

/** The Marquise and the Eyrie with Nell as the Knaves, whose three Captains start in forests B, D and G. */
export async function startGameWithKnaves(meet: Meet) {
  const factions = { Ann: 'Marquise de Cat', Bob: 'Eyrie Dynasties', Nell: 'Knaves of the Deepwood' };
  const { players } = await openRoom(meet, '/', factions);
  const [cats, birds, knaves] = players as [Person, Person, Person];
  await setUpSides(cats, birds, players);
  for (const captain of ['Thief', 'Gladiator', 'Jailor'])
    await change(players, () =>
      knaves.actions.getByRole('button', { name: new RegExp(`^${captain}`) }).click(),
    );
  for (const forest of ['B', 'D', 'G'])
    await change(players, () =>
      knaves.map.getByRole('button', { name: new RegExp(`^Forest ${forest}\\b`) }).click(),
    );
  return { cats, birds, knaves, players };
}

export async function setUpSides(cats: Person, birds: Person, players: Person[]) {
  // The keep, then a building at a time. The last one is the only one left, so nobody asks which.
  for (const [place, building] of [['Fox 1'], ['Fox 1', 'Sawmill'], ['Mouse 5', 'Workshop'], ['Rabbit 4']]) {
    await change(players, async () => {
      await cats.clearing(place as string).click();
      if (building) await cats.actions.getByRole('button', { name: building }).click();
    });
  }
  await change(players, () => birds.button(/^Despot/).click());
}

/** Instead of the base game alone, which every room starts with. */
export async function allowAnyFaction(player: Person) {
  await player.button('Any faction').click();
  await expect(player.button('Any faction')).toHaveAttribute('aria-pressed', 'true');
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
  try {
    await expect.poll(shown).toBeGreaterThan(before);
  } catch (error) {
    const stories = await Promise.all(everyone.map((p) => p.story()));
    throw new Error([`Not everyone saw what came after version ${before}.`, ...stories].join('\n'), {
      cause: error,
    });
  }
}

/** Someone who must decide, from what they see. Both sides of a battle choose what takes their hits at once (Law 4.3.6). */
export async function whoDecides(players: Person[]): Promise<Person> {
  let asked: boolean[] = [];
  await expect(async () => {
    asked = await Promise.all(players.map((p) => p.mustDecide()));
    expect(asked.filter(Boolean).length, 'players who must decide, unless somebody has won').toBeGreaterThan(
      0,
    );
  }).toPass({ timeout: 30_000 });
  return players[asked.indexOf(true)] as Person;
}

/** What to press, best first. Anything else, such as a place or a card, comes in the middle and is left to chance. */
const TASTE: [RegExp, number][] = [
  [/^Play Ambush!/, 0],
  [/^(End the March|Add no more)$/, 1],
  [/^Sawmill$/, 2],
  [/^Revolt/, 2],
  [/^Complete a quest/, 2],
  [/^Explore/, 3],
  [/^Spread sympathy/, 3],
  [/^(Craft no more|Do no more|Reconcile none)/, 20],
  [/^Craft/, 3],
  [/^(Place a Peaceful enclave|Integrate|Rally)/, 3],
  [/^(Reconcile|Provoke)/, 8],
  [/^Build/, 4],
  [/extra action/i, 5],
  [/^Overwork/, 6],
  [/^(Sanctify|Convert|Score a garden)/, 2],
  [/^Sacrifice/, 6],
  [/^Train an officer/, 6],
  [/^Sway/, 3],
  [/^(Encamp|Delve|Recover)$/, 3],
  [/^Shift/, 25],
  [/^(Assemble|Agitate|Empower|Banish)$/, 4],
  [/^(Choose another card|Remove an assembly|Return a Loyalist)/, 26],
  [/^(Only return it|Return all|Not now)/, 20],
  [/^Act with/, 4],
  [/^(Assault|Nab|Skirmish|Filch)$/, 5],
  [/^(Dash|Revel|Serve|Gift)\b/, 8],
  [/^(Retire|Dash no further|Stay there|Leave them there)/, 20],
  [/^Mobilize/, 7],
  [/^Recruit/, 7],
  [/^Aid$/, 7],
  [/^(Steal|(Use )?Day Labor|Repair)/, 7],
  [/^Battle/, 8],
  [/^(Trade post|Buy Mercenaries|Buy Riverboats)/, 4],
  [/^(Go on|Do something else)$/, 20],
  // Or they would go on changing what it costs.
  [/^(Hand Card|Riverboats|Mercenaries): cost/, 25],
  [/^(March|Move)$/, 9],
  [/^(End turn|End Daylight|Go to \w+|Resolve the Decree|Continue)$/, 20],
  // It turns the steps of a turn round, and the tests go by the usual ones.
  [/^Grandiose/, 20],
  [/turmoil/, 30],
];
const taste = (name: string) => TASTE.find(([words]) => words.test(name))?.[1] ?? 10;
const MAX_CLICKS = 20;

/** The browser puts a space after a clearing's name, which stands beside its picture: "Fox 6 , Fox 8". */
const exactly = (name: string) =>
  new RegExp(
    `^${name
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\s+/g, '\\s+')
      .replace(/(?=[,:;])/g, '\\s*')}$`,
  );

/** Make one choice by pressing buttons, whatever is being asked, without knowing the rules. The peaceful rather end their turn than battle. */
export async function choose(player: Person, isPeaceful = false) {
  const tasteOf = (name: string) => (isPeaceful && /^Battle/.test(name) ? 22 : taste(name));
  const { actions, choices } = player;
  for (let click = 0; click < MAX_CLICKS && player.choices === choices; click++) {
    let names: string[] = [];
    await expect(async () => {
      names = await actions.getByRole('button').evaluateAll((buttons) => {
        // When enough has been chosen, another click would only exchange it.
        const isDone = buttons.some((b) => /All chosen\./.test(b.closest('fieldset')?.textContent ?? ''));
        return buttons
          .filter((b) => !b.matches(`:disabled, ${isDone ? '[aria-pressed]' : '[aria-pressed=true]'}`))
          .map((b) => b.getAttribute('aria-label') ?? b.textContent ?? '')
          .filter(
            (name) => !/^(Undo|Ask to undo|Back|Cancel|Fewer: .*|Hide the list of choices)$/.test(name),
          );
      });
      expect(names.length > 0 || player.choices > choices, 'something to press').toBe(true);
    })
      .toPass({ timeout: 15_000 })
      .catch(async (cause) => {
        throw new Error(`Nothing to press for 15 seconds.\n${await player.story()}`, { cause });
      });
    if (player.choices > choices) return;
    const best = Math.min(...names.map(tasteOf));
    const good = names.filter((name) => tasteOf(name) === best);
    const name = good[Math.floor(Math.random() * good.length)] as string;
    // Several can have the same name, such as two damaged boots. Pressing one that is chosen would take it back.
    const free = actions.locator(':enabled:not([aria-pressed=true])');
    await actions
      .getByRole('button', { name: exactly(name) })
      .and(free)
      .first()
      .click();
  }
  if (player.choices === choices)
    throw new Error(`No choice after ${MAX_CLICKS} clicks.\n${await player.story()}`);
}

/** Let them play on until this player could end their turn, or their phase with another button. */
export async function untilActing(player: Person, players: Person[], end = 'End turn', isPeaceful = false) {
  for (;;) {
    const next = await whoDecides(players);
    if (next === player && (await player.button(end).isVisible())) return;
    await change(players, () => choose(next, isPeaceful));
  }
}

/** After a click on a clearing: whether the Marquise can march to it. If nothing else can be done there, that is begun already. */
export const canMarchHere = async (cats: Person): Promise<boolean> =>
  (await cats.button('March to here').isVisible()) ||
  (await cats.actions.getByRole('heading', { name: /^March to .* from which clearing/ }).isVisible());
export async function marchHere(cats: Person) {
  const march = cats.button('March to here');
  if (await march.isVisible()) await march.click();
  await choose(cats);
}

/** The Marquise goes to where the Eyrie are, unless some of them are here already, and attacks. */
export async function attack(cats: Person, birds: Person, players: Person[]) {
  const battle = cats.button(/^Battle/);
  if (await battle.isDisabled()) {
    const map = cats.page.getByRole('group', { name: 'Map' });
    const theirs = map.getByRole('button', { name: new RegExp(`${birds.name}: \\d+ warrior`) });
    for (let i = 0; i < (await theirs.count()); i++) {
      await theirs.nth(i).click();
      if (await canMarchHere(cats)) break;
      await cats.button('Cancel').click();
    }
    await change(players, () => marchHere(cats));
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
