import { expect, test } from 'vitest';
import {
  type FactionId,
  type GameEvent,
  type GameState,
  getCard,
  rules,
  setUp,
  TOY_FACTIONS,
} from '../src/index.ts';
import { MAX_STEPS, playBots } from './bot.ts';
import { autumnGame, realCardRules, type StubFaction, stubGame, stubRules } from './stubs/index.ts';

const TABLES: StubFaction[][] = [
  ['cats', 'birds'],
  ['birds', 'mice'],
  ['rogue', 'cats', 'mice'],
  ['mice', 'rogue', 'birds', 'cats'],
];
/** On the Autumn map only, since the practice colours don't know another. */
const MARQUISE_TABLES: FactionId[][] = [
  ['marquise', 'birds'],
  ['mice', 'marquise'],
  ['rogue', 'marquise', 'birds'],
  ['marquise', 'mice', 'birds', 'rogue'],
  ['marquise', 'orange'],
  ['blue', 'marquise', 'orange'],
];
const EYRIE_TABLES: FactionId[][] = [
  ['eyrie', 'marquise'],
  ['mice', 'eyrie'],
  ['rogue', 'eyrie'],
  ['eyrie', 'birds'],
  ['marquise', 'eyrie', 'orange'],
  ['mice', 'rogue', 'eyrie', 'cats'],
];
const ALLIANCE_TABLES: FactionId[][] = [
  ['alliance', 'marquise'],
  ['eyrie', 'alliance'],
  ['rogue', 'alliance', 'cats'],
  ['alliance', 'birds', 'cats', 'rogue'],
  ['alliance', 'orange'],
  ['marquise', 'eyrie', 'alliance'],
];
/** With a single Vagabond, so never next to the rogue, who is one too. */
const VAGABOND_TABLES: FactionId[][] = [
  ['vagabond', 'marquise'],
  ['alliance', 'vagabond'],
  ['vagabond', 'birds'],
  ['mice', 'vagabond', 'cats'],
  ['orange', 'vagabond', 'marquise'],
  ['eyrie', 'vagabond', 'alliance'],
  ['marquise', 'eyrie', 'alliance', 'vagabond'],
];
const GAMES = 10;

test('random players finish every game, and nothing is lost, leaked or stuck on the way', () => {
  const kinds = new Set<string>();
  const events = new Set<string>();
  for (const factions of TABLES) {
    for (let seed = 1; seed <= GAMES; seed++) {
      const game = playBots(stubRules, stubGame(factions, seed), seed, MAX_STEPS);
      for (const k of game.kinds) kinds.add(k);
      for (const e of game.events) events.add(e);
    }
  }
  // Guard against games that pass only because nothing interesting happened. An ally in a battle takes three players
  // in one clearing, which is too rare to count on here, and is tested in battle.test.ts.
  expect([...kinds].filter((k) => !/^(birds|cats)\.|^rogue\.ally$/.test(k)).toSorted()).toEqual([
    'battle.ambush',
    'battle.effect',
    'battle.foil',
    'battle.hits',
    'hand.discard',
    'mice.birdsong',
    'mice.daylight',
    'mice.operations',
    'mice.outrage',
    'rogue.action',
    'rogue.forest',
    'rogue.slip',
    'rogue.travel',
    'rogue.wreckage',
    'triggers.order',
    'triggers.side',
    'turn.effect',
  ]);
  expect(kinds).toContain('cats.hospitals');
  const rare = [
    'battleJoined',
    'warriorsKept',
    'forestsFilled',
    'tokenTurned',
    'pondOpened',
    'warriorsCamped',
    // For two of the Vagabond's characters.
    'clearingScorched',
    'pileShuffled',
    // For Silver-Tongue.
    'ruleTreated',
    // For the maps of the expansions.
    'ferryMoved',
    'pathOpened',
    // For landmarks.
    'landmarksDealt',
    'landmarkPlaced',
    'marketStocked',
    'marketSwapped',
    'warriorsReturned',
    // For hirelings.
    'hirelingEarned',
    'hirelingHired',
    'hirelingTired',
    // For the advanced setup.
    'draftDealt',
    'factionDrafted',
    // For two Vagabonds, whose games botsVagabonds.test.ts plays.
    'ruinSeen',
    'ruinKept',
  ];
  expect([...EVENTS].filter((e) => !events.has(e) && !rare.includes(e))).toEqual([]);
}, 180_000);

/** Every type there is, or this won't compile. */
const EVENTS = new Set(
  Object.keys({
    abilityUsed: 0,
    named: 0,
    hirelingEarned: 0,
    hirelingHired: 0,
    hirelingTired: 0,
    draftDealt: 0,
    factionDrafted: 0,
    ambushDeclined: 0,
    ambushPlayed: 0,
    battleEnded: 0,
    battleJoined: 0,
    battleStarted: 0,
    cardCrafted: 0,
    cardMoved: 0,
    clearingScorched: 0,
    craftersActivated: 0,
    deckShuffled: 0,
    pondOpened: 0,
    diceRolled: 0,
    forestsFilled: 0,
    tokenTurned: 0,
    faction: 0,
    ferryMoved: 0,
    gameWon: 0,
    handShown: 0,
    hitsCounted: 0,
    itemMoved: 0,
    itemsChanged: 0,
    landmarkPlaced: 0,
    landmarksDealt: 0,
    marketStocked: 0,
    marketSwapped: 0,
    pathOpened: 0,
    pawnPlaced: 0,
    phaseStarted: 0,
    piecesMoved: 0,
    piecesPlaced: 0,
    piecesRemoved: 0,
    pileFilled: 0,
    pileShuffled: 0,
    ruinRemoved: 0,
    ruinsFilled: 0,
    ruinSeen: 0,
    ruinKept: 0,
    ruleTreated: 0,
    scored: 0,
    startingClearing: 0,
    turnStarted: 0,
    victoryChanged: 0,
    warriorsBoxed: 0,
    warriorsCamped: 0,
    warriorsKept: 0,
    warriorsReturned: 0,
  } satisfies Record<GameEvent['type'], 0>),
);

test('so do they on the Autumn map with the base deck', () => {
  const events = new Set<string>();
  const used = new Set<string>();
  const on = (_: unknown, happened: GameEvent[]) => {
    for (const e of happened) if (e.type === 'abilityUsed' && e.card) used.add(getCard(e.card).name);
  };
  for (const factions of TABLES) {
    for (let seed = 1; seed <= 6; seed++) {
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const e of game.events) events.add(e);
    }
  }
  for (const e of ['cardCrafted', 'itemMoved', 'ruinRemoved', 'victoryChanged']) expect(events).toContain(e);
  // The effects that turn up most. Each has its own tests in test/effects.
  for (const name of [
    'Armorers',
    'Better Burrow Bank',
    'Cobbler',
    'Codebreakers',
    'Sappers',
    'Tax Collector',
  ]) {
    expect(used).toContain(name);
  }
}, 180_000);

test('so do they with the Marquise', () => {
  const kinds = new Set<string>();
  for (const factions of MARQUISE_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS);
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...kinds].filter((k) => k.startsWith('marquise.')).toSorted()).toEqual([
    'marquise.buildings',
    'marquise.hospitals',
    'marquise.keep',
    'marquise.march',
    'marquise.wood',
  ]);
}, 180_000);

test('so do they with the Eyrie, through every leader and every way into turmoil', () => {
  const seen = new Set<string>();
  for (const factions of EYRIE_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, {
        on(s, events) {
          for (const e of events) {
            if (e.type !== 'faction' || s.seats[e.seat]?.faction !== 'eyrie') continue;
            const { type, leader, column } = e.event;
            seen.add([type, leader ?? column ?? ''].join(' ').trim());
          }
        },
      });
      for (const k of game.kinds) if (k.startsWith('eyrie.')) seen.add(k);
    }
  }
  const leaders = ['builder', 'charismatic', 'commander', 'despot'];
  const columns = ['recruit', 'move', 'battle', 'build'];
  expect([...seen].toSorted()).toEqual(
    [
      ...['corner', 'leader', 'add', 'roost', 'turmoil', 'craft', 'decree', 'end'].map((k) => `eyrie.${k}`),
      ...leaders.flatMap((x) => [`leaderChosen ${x}`, `leaderDeposed ${x}`]),
      ...columns.flatMap((x) => [`orderCarriedOut ${x}`, `turmoil ${x}`]),
      'newClutch',
    ].toSorted(),
  );
}, 180_000);

test('so do they with the Woodland Alliance', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of ALLIANCE_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'piecesPlaced') seen.add(e.name);
          if (e.type === 'piecesRemoved') for (const p of e.pieces) seen.add(`${p.name} lost`);
          if (e.type === 'scored') seen.add(e.reason);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect(kinds).toContain('alliance.outrage');
  for (const x of ['base-fox', 'base-rabbit', 'base-mouse'])
    expect([...seen]).toEqual(expect.arrayContaining([x, `${x} lost`]));
  for (const x of ['sympathy lost', 'spreading sympathy', 'organizing']) expect(seen).toContain(x);
}, 180_000);

test('so do they with the Vagabond', () => {
  const kinds = new Set<string>();
  const events = new Set<string>();
  for (const factions of VAGABOND_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS);
      for (const k of game.kinds) kinds.add(k);
      for (const e of game.events) events.add(e);
    }
  }
  // Fighting next to an ally takes too much luck to count on here.
  expect(
    [...kinds].filter((k) => k.startsWith('vagabond.') && !/ally|instigate|coerce/.test(k)).toSorted(),
  ).toEqual([
    'vagabond.aid',
    'vagabond.capacity',
    'vagabond.character',
    'vagabond.damage',
    'vagabond.forest',
    'vagabond.refresh',
    'vagabond.slip',
  ]);
  for (const e of ['ruinRemoved', 'victoryChanged', 'itemsChanged']) expect(events).toContain(e);
}, 180_000);

test('so do players of the practice faction', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const players = 2 + (seed % 3);
    const start = setUp(TOY_FACTIONS.slice(0, players), [seed, 2, 3, 4]);
    start.setup.targetScore = 10; // they score too slowly for more
    playBots(rules, start, seed, MAX_STEPS);
  }
}, 60_000);
