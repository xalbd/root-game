import { expect, test } from './fixtures.ts';
import type { Person } from './person.ts';
import { attackInTheMiddle, change, SHARED, startGame, whoDecides } from './play.ts';

const FITS_THE_MIDDLE = /^Ambush! \((Fox|Bird)\)$/;

/** Draw and end turns until the player to act faces someone who can ambush them in the clearing they share. */
async function untilAmbushIsPossible(players: Person[]) {
  for (;;) {
    const attacker = await whoDecides(players);
    const defender = players.find((p) => p !== attacker) as Person;
    const card = (await defender.cards()).find((name) => FITS_THE_MIDDLE.test(name));
    const canAct = !(await attacker.actions.getByRole('heading', { name: 'No actions left' }).isVisible());
    if (card && canAct) return { attacker, defender, card };
    const draw = attacker.button('Draw a card');
    await change(players, () => (canAct ? draw : attacker.button('End turn')).click());
  }
}

test('the defender is asked about an ambush while the attacker only sees that they wait', async ({
  meet,
}) => {
  const { players } = await startGame(meet);
  const { attacker, defender, card } = await untilAmbushIsPossible(players);
  await change(players, () => attackInTheMiddle(attacker, defender));

  await expect(attacker.banner).toContainText('Your turn, on hold');
  await expect(attacker.banner).toContainText(`Waiting on ${defender.name}: deciding whether to ambush`);
  await expect(attacker.actions).toContainText('Nothing for you to do right now.');
  await expect(attacker.page.getByText(/Play Ambush|No ambush/)).toHaveCount(0);

  await expect(defender.banner).toContainText('Your decision');
  await expect(defender.actions.getByRole('heading')).toHaveText('Battle in Fox 6 (centre left)');
  await change(players, () =>
    defender.actions
      .getByRole('button', { name: `Play ${card}` })
      .first()
      .click(),
  );

  // The attacker holds cards, so they are always asked to foil it.
  await expect(defender.banner).toContainText(
    `Waiting on ${attacker.name}: deciding whether to foil the ambush`,
  );
  await change(players, () => attacker.button('Take the hits').click());
  for (const p of players) {
    await expect(p.log).toContainText(`${defender.name} ambushed with ${card}.`);
    await expect(p.clearing(SHARED)).toHaveAccessibleName(
      new RegExp(`^Fox 6 .centre left.\\. ${defender.name}: 2`),
    );
    expect(await p.score(defender.name)).toBe(2);
    expect(await p.score(attacker.name)).toBe(0);
  }
  await expect(attacker.banner.getByRole('heading')).toHaveText(/Your turn$/);
});
