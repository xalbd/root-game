import { expect, test } from 'vitest';
import { CHARACTERS, type Character } from '../src/factions/vagabond/board.ts';
import type { FactionId, GameEvent } from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules } from './stubs/index.ts';

/** Random players of every character, and what it is that only they do. */
const SIGNS: Partial<Record<Character, string>> = {
  thief: 'Steal',
  tinker: 'Day Labor',
  ranger: 'Hideout',
  vagrant: 'Instigate',
  arbiter: 'Protector',
  scoundrel: 'Scorched Earth',
  adventurer: 'Improvise',
  harrier: 'glide',
  cheat: 'Con',
  gladiator: 'Duel',
  jailor: 'Coerce',
};
const TABLES: FactionId[][] = [
  ['vagabond', 'marquise'],
  ['riverfolk', 'eyrie', 'vagabond'],
  ['alliance', 'vagabond', 'marquise', 'cult'],
  ['council', 'vagabond', 'duchy'],
];

for (const character of Object.keys(CHARACTERS) as Character[]) {
  test(`random players finish every game with the ${CHARACTERS[character].name}`, () => {
    const seen = new Set<string>();
    const on = (_: unknown, events: GameEvent[]) => {
      for (const e of events) {
        if (e.type === 'named') seen.add(e.name);
        if (e.type === 'hitsCounted') seen.add('hits');
      }
    };
    for (const factions of TABLES)
      for (let seed = 1; seed <= 2; seed++) {
        const start = autumnGame(factions, seed);
        start.setup.targetScore = 15; // enough for every action to come up
        playBots(realCardRules, start, seed, MAX_STEPS, { on, prefer: character });
      }
    const sign = SIGNS[character];
    if (sign && sign !== 'glide') expect(seen).toContain(sign);
  }, 180_000);
}

test('law 9.7: they finish every game with two Vagabonds', () => {
  const seen = new Set<string>();
  const on = (_: unknown, events: GameEvent[]) => {
    for (const e of events) seen.add(e.type === 'faction' ? String(e.event.type) : e.type);
  };
  for (const factions of [
    ['vagabond', 'vagabond-2', 'marquise', 'hundreds'],
    ['eyrie', 'vagabond-2', 'riverfolk', 'vagabond', 'alliance'],
  ])
    for (let seed = 1; seed <= 3; seed++)
      playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
  for (const e of ['ruinSeen', 'questsShared']) expect(seen).toContain(e);
}, 180_000);

/** Decisions that were asked before the clearing burned down can still lead there. */
const GRACE = 12;
test.each([
  [['marquise', 'eyrie', 'alliance', 'cult']],
  [['riverfolk', 'duchy', 'corvid', 'vagabond']],
  [['hundreds', 'keepers', 'council', 'diaspora']],
  [['knaves', 'duchy', 'council', 'riverfolk']],
] satisfies [FactionId[]][])(
  'law 26.6.2: nothing ever gets to a clearing that burned down: %s',
  (factions) => {
    for (let seed = 1; seed <= 4; seed++) {
      const at = `c${1 + seed * 2}`;
      let since = 0;
      playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, {
        on(s, events, step) {
          if (!since && s.turn.number > 1) {
            s.scorched = [at];
            since = step;
          }
          if (!since || step < since + GRACE) return;
          for (const e of events) {
            const arrives =
              (e.type === 'piecesPlaced' && e.at === at) ||
              ((e.type === 'piecesMoved' || e.type === 'pawnPlaced') &&
                JSON.stringify(e).includes(`"to":{"at":"clearing","clearing":"${at}"}`));
            if (arrives) throw new Error(`${JSON.stringify(e)} while deciding ${s.pending[0]?.kind}`);
          }
        },
      });
    }
  },
  180_000,
);
