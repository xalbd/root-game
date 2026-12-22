import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { attackInTheMiddle, change, homeOf, SHARED, startGame, watch, whoDecides } from './play.ts';
import { expectSecretsKept } from './secrets.ts';

/** Simulated games with this policy took 86 choices on average, and never more than 115 in 20,000. */
const MAX_CHOICES = 300;

/** The clearing between each corner and the one that both players start in. */
const ON_THE_WAY: Record<string, string> = { 'Fox 1': 'Rabbit 4', 'Rabbit 12': 'Mouse 11' };

/** Draw once a turn, then send everyone to the shared clearing and fight there. */
async function choose(player: Person, opponent: Person) {
  const { actions } = player;
  if (await actions.getByRole('heading', { name: /^Battle in/ }).isVisible()) {
    const ambush = actions.getByRole('button', { name: /^Play Ambush!/ }).first();
    if (await ambush.isVisible()) return ambush.click();
    return actions.getByRole('button', { name: /^(No ambush|Take the hits)$/ }).click();
  }
  const draw = player.button('Draw a card');
  if (await actions.getByRole('heading', { name: '(3 left)' }).isVisible()) {
    if (await draw.isEnabled()) return draw.click();
  }
  const end = player.button('End turn');
  if (await actions.getByRole('heading', { name: 'No actions left' }).isVisible()) return end.click();

  const isIn = async (p: Person, place: string) =>
    (await player.clearing(place).getAttribute('aria-label'))?.includes(`${p.name}: `);
  if ((await isIn(player, SHARED)) && (await isIn(opponent, SHARED))) {
    return attackInTheMiddle(player, opponent);
  }
  const home = await homeOf(player);
  const between = ON_THE_WAY[home] as string;
  if (await isIn(player, between)) return moveAll(player, between, SHARED);
  if (await isIn(player, home)) return moveAll(player, home, between);
  const recruit = player.button(/^Recruit/);
  return (await recruit.isEnabled()) ? recruit.click() : end.click();
}

async function moveAll(player: Person, from: string, to: string) {
  await player.clearing(from).click();
  await player.button('Move from here').click();
  await player.clearing(to).click();
  const all = player.button(/^All \d$/);
  if (await all.isEnabled()) await all.click();
  await player.button(new RegExp(`^Move \\d warriors? from .+ to ${to} `)).click();
}

test('a whole game, with the same scores and result for everyone', async ({ meet, people }) => {
  const { link, players } = await startGame(meet);
  const cat = await meet('Cat');
  await watch(cat, link);
  const [ann, bob] = players as [Person, Person];
  const everyone = [ann, bob, cat];
  const scoresFor = async (p: Person) => ({ Ann: await p.score('Ann'), Bob: await p.score('Bob') });
  const over = ann.page.getByRole('heading', { name: / won the game$/ });

  for (let i = 0; !(await over.isVisible()); i++) {
    expect(i, 'choices made').toBeLessThan(MAX_CHOICES);
    const player = await whoDecides(players);
    await change(everyone, () => choose(player, player === ann ? bob : ann));
    const [scores, ...others] = await Promise.all(everyone.map(scoresFor));
    for (const other of others) expect(other).toEqual(scores);
  }

  const { Ann, Bob } = await scoresFor(ann);
  expect(Math.max(Ann, Bob)).toBeGreaterThanOrEqual(10);
  const result = await ann.actions.getByRole('listitem').allInnerTexts();
  const winners = players.filter((p) =>
    result.some((line) => new RegExp(`${p.name}: \\d+ \\(winner\\)$`).test(line)),
  );
  expect(winners.length).toBeGreaterThan(0);
  for (const p of everyone) {
    expect(await p.actions.getByRole('listitem').allInnerTexts()).toEqual(result);
    const title = winners.includes(p) ? 'You win!' : `${winners.map((w) => w.name).join(' and ')} won`;
    await expect(p.banner.getByRole('heading')).toHaveText(title);
    await expect(p.button('End turn')).toHaveCount(0);
  }
  expect(expectSecretsKept(people)).toBeGreaterThan(100);
});
