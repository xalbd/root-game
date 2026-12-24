import { expect, test } from 'vitest';
import {
  type FactionId,
  type GameEvent,
  type GameState,
  getCard,
  MOOD_IDS,
  PLOTS,
  rules,
  setUp,
  TOY_FACTIONS,
} from '../src/index.ts';
import { playBots } from './bot.ts';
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
const CULT_TABLES: FactionId[][] = [
  ['cult', 'marquise'],
  ['eyrie', 'cult'],
  ['cult', 'birds'],
  ['mice', 'cult', 'cats'],
  ['cult', 'alliance', 'vagabond'],
  ['marquise', 'eyrie', 'vagabond', 'cult'],
];
const RIVERFOLK_TABLES: FactionId[][] = [
  ['riverfolk', 'marquise'],
  ['eyrie', 'riverfolk'],
  ['mice', 'riverfolk', 'cats'],
  ['riverfolk', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'marquise'],
  ['marquise', 'eyrie', 'vagabond', 'riverfolk'],
];
const DUCHY_TABLES: FactionId[][] = [
  ['duchy', 'marquise'],
  ['eyrie', 'duchy'],
  ['mice', 'duchy', 'cats'],
  ['duchy', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'duchy'],
  ['marquise', 'eyrie', 'vagabond', 'duchy'],
];
const CORVID_TABLES: FactionId[][] = [
  ['corvid', 'marquise'],
  ['eyrie', 'corvid'],
  ['mice', 'corvid', 'cats'],
  ['corvid', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'corvid'],
  ['duchy', 'eyrie', 'vagabond', 'corvid'],
];
const HUNDREDS_TABLES: FactionId[][] = [
  ['hundreds', 'marquise'],
  ['eyrie', 'hundreds'],
  ['mice', 'hundreds', 'cats'],
  ['hundreds', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'hundreds'],
  ['corvid', 'duchy', 'vagabond', 'hundreds'],
];
const KEEPERS_TABLES: FactionId[][] = [
  ['keepers', 'marquise'],
  ['eyrie', 'keepers'],
  ['mice', 'keepers', 'cats'],
  ['keepers', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'keepers'],
  ['hundreds', 'corvid', 'keepers', 'duchy'],
];
const COUNCIL_TABLES: FactionId[][] = [
  ['council', 'marquise'],
  ['eyrie', 'council'],
  ['mice', 'council', 'cats'],
  ['council', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'council'],
  ['hundreds', 'corvid', 'council', 'duchy'],
  ['keepers', 'council', 'marquise'],
];
const DIASPORA_TABLES: FactionId[][] = [
  ['diaspora', 'marquise'],
  ['eyrie', 'diaspora'],
  ['mice', 'diaspora', 'cats'],
  ['diaspora', 'alliance', 'vagabond'],
  ['cult', 'riverfolk', 'diaspora'],
  ['hundreds', 'corvid', 'diaspora', 'duchy'],
  ['keepers', 'diaspora', 'council'],
];
const GAMES = 10;
const MAX_STEPS = 4000;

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
  const rare = ['battleJoined', 'warriorsKept', 'forestsFilled', 'tokenTurned', 'pondOpened'];
  expect([...EVENTS].filter((e) => !events.has(e) && !rare.includes(e))).toEqual([]);
}, 60_000);

/** Every type there is, or this won't compile. */
const EVENTS = new Set(
  Object.keys({
    abilityUsed: 0,
    named: 0,
    ambushDeclined: 0,
    ambushPlayed: 0,
    battleEnded: 0,
    battleJoined: 0,
    battleStarted: 0,
    cardCrafted: 0,
    cardMoved: 0,
    craftersActivated: 0,
    deckShuffled: 0,
    pondOpened: 0,
    diceRolled: 0,
    forestsFilled: 0,
    tokenTurned: 0,
    faction: 0,
    gameWon: 0,
    handShown: 0,
    hitsCounted: 0,
    itemMoved: 0,
    itemsChanged: 0,
    pawnPlaced: 0,
    phaseStarted: 0,
    piecesMoved: 0,
    piecesPlaced: 0,
    piecesRemoved: 0,
    pileFilled: 0,
    ruinRemoved: 0,
    ruinsFilled: 0,
    scored: 0,
    startingClearing: 0,
    turnStarted: 0,
    victoryChanged: 0,
    warriorsBoxed: 0,
    warriorsKept: 0,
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
}, 60_000);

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
}, 60_000);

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
}, 60_000);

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
}, 60_000);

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
  expect([...kinds].filter((k) => k.startsWith('vagabond.') && k !== 'vagabond.ally').toSorted()).toEqual([
    'vagabond.aid',
    'vagabond.capacity',
    'vagabond.character',
    'vagabond.damage',
    'vagabond.forest',
    'vagabond.refresh',
    'vagabond.slip',
  ]);
  for (const e of ['ruinRemoved', 'victoryChanged', 'itemsChanged']) expect(events).toContain(e);
}, 60_000);

test('so do they with the Lizard Cult', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of CULT_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) if (e.type === 'named') seen.add(e.name);
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect(kinds).toContain('cult.crusade');
  for (const x of ['Crusade', 'Convert', 'Sanctify', 'Fear of the Faithful']) expect(seen).toContain(x);
}, 60_000);

test('so do they with the Riverfolk Company', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of RIVERFOLK_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'battleJoined') seen.add(e.type);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'faction' && e.event.service) seen.add(`${e.event.type} ${e.event.service}`);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...kinds].filter((k) => k.startsWith('riverfolk.')).toSorted()).toEqual([
    'riverfolk.disruption',
    'riverfolk.firstPrices',
    'riverfolk.pay',
    'riverfolk.prices',
    'riverfolk.services',
    'riverfolk.start',
  ]);
  for (const x of [
    'Trade Disruption',
    'Protectionism',
    'Export',
    'dividends',
    'battleJoined',
    'serviceBought card',
    'serviceBought boats',
    'serviceBought mercenaries',
  ]) {
    expect(seen).toContain(x);
  }
}, 60_000);

test('so do they with the Underground Duchy', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of DUCHY_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'faction' && e.event.minister) seen.add(`${e.event.type} ${e.event.minister}`);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...kinds].filter((k) => k.startsWith('duchy.')).toSorted()).toEqual([
    'duchy.again',
    'duchy.corner',
    'duchy.failure',
    'duchy.mayor',
    'duchy.minister',
  ]);
  for (const x of ['Dig', 'Foremole', 'Captain', 'Marshal', 'Brigadier', 'Banker', 'Mayor as Captain'])
    expect(seen).toContain(x);
  for (const x of ['duchess', 'baron', 'earl']) expect(seen).toContain(`swayed ${x}`);
}, 60_000);

test('so do they with the Corvid Conspiracy', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of CORVID_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'faction' && e.event.plot) seen.add(`${e.event.type} ${e.event.plot}`);
          if (e.type === 'faction' && e.event.type === 'exposed') seen.add(`exposed ${e.event.isRight}`);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...kinds].filter((k) => k.startsWith('corvid.') && k !== 'corvid.muster').toSorted()).toEqual([
    'corvid.expose',
    'corvid.scatter',
  ]);
  for (const what of ['plotted', 'flipped', 'plotLost'])
    for (const plot of PLOTS) expect(seen).toContain(`${what} ${plot}`);
  for (const x of ['Exert', 'exposed true', 'exposed false']) expect(seen).toContain(x);
}, 60_000);

test('so do they with the Lord of the Hundreds', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of HUNDREDS_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'faction' && e.event.type === 'moodChosen') seen.add(`mood ${e.event.mood}`);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'piecesRemoved') for (const p of e.pieces) seen.add(`${p.name} lost`);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...kinds].filter((k) => k.startsWith('hundreds.') && k !== 'hundreds.muster').toSorted()).toEqual([
    'hundreds.advance',
    'hundreds.anoint',
    'hundreds.corner',
    'hundreds.jubilant',
    'hundreds.lavish',
    'hundreds.loot',
    'hundreds.mood',
    'hundreds.overflow',
    'hundreds.spoils',
    'hundreds.spread',
    'hundreds.trade',
  ]);
  for (const mood of MOOD_IDS) expect(seen).toContain(`mood ${mood}`);
  for (const x of ['Raze', 'Incite', 'Anoint', 'Looters', 'Lavish', 'Stubborn', 'Build', 'warlord lost'])
    expect(seen).toContain(x);
}, 60_000);

test('so do they with the Keepers in Iron', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of KEEPERS_TABLES) {
    for (let seed = 1; seed <= 4; seed++) {
      const on = (_s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'faction' && e.event.type === 'retainerMoved')
            seen.add(e.event.to === null ? 'retainer lost' : 'retainer shifted');
          if (e.type === 'piecesMoved' && e.pieces.some((p) => p.kind === 'token')) seen.add('relic moved');
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  // A second relic in one go is too rare, and is tested in keepers.test.ts.
  expect([...kinds].filter((k) => k.startsWith('keepers.') && k !== 'keepers.recover').toSorted()).toEqual([
    'keepers.carry',
    'keepers.corner',
    'keepers.delve',
    'keepers.edge',
    'keepers.gather',
    'keepers.trophy',
  ]);
  for (const x of ['Encamp', 'Decamp', 'Delve', 'Recover', 'Live Off the Land', 'Prized Trophies'])
    expect(seen).toContain(x);
  for (const x of ['retainer lost', 'retainer shifted', 'relic moved']) expect(seen).toContain(x);
}, 60_000);

test('so do they with the Twilight Council, and nobody else changes a governed clearing', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  const broken: string[] = [];
  for (const factions of COUNCIL_TABLES) {
    const seat = factions.indexOf('council');
    for (let seed = 1; seed <= 2; seed++) {
      const on = (s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'faction') seen.add(e.event.type);
        }
        // Law 17.2.3
        if (s.stack.some((f) => f.kind === 'battle')) return;
        if (events.some((e) => e.type === 'battleStarted' || e.type === 'battleEnded')) return;
        const isGoverned = (at: string) =>
          s.board[at]?.tokens.some((t) => t.name === 'governing') &&
          !events.some((e) => e.type === 'tokenTurned');
        for (const e of events) {
          if (e.type === 'piecesPlaced' && e.seat !== seat && isGoverned(e.at))
            broken.push(`placed ${e.name}`);
          if (e.type === 'piecesRemoved')
            for (const p of e.pieces)
              if (p.by !== seat && isGoverned(p.at)) broken.push(`removed ${p.name} (${factions[p.by]})`);
        }
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  expect([...new Set(broken)]).toEqual([]);
  // Too rare to count on, and tested in council.test.ts: enough warriors lost to a die for a choice, and an attack that
  // banishes to more than one clearing. So is an attack on somebody else at an assembly.
  expect([...kinds].filter((k) => k.startsWith('council.') && k !== 'council.empowered').toSorted()).toEqual([
    'council.act',
    'council.adjourn',
    'council.convene',
    'council.corner',
    'council.entreated',
    'council.loyalists',
    'council.plea',
    'council.returned',
    'council.second',
  ]);
  for (const x of ['Agitate', 'Sleep', 'Inspire', 'entreated', 'empowered']) expect(seen).toContain(x);
}, 60_000);

test('so do they with the Lilypad Diaspora and its frog cards', () => {
  const kinds = new Set<string>();
  const seen = new Set<string>();
  for (const factions of DIASPORA_TABLES) {
    for (let seed = 1; seed <= 2; seed++) {
      const on = (s: GameState, events: GameEvent[]) => {
        for (const e of events) {
          if (e.type === 'named') seen.add(e.name);
          if (e.type === 'scored') seen.add(e.reason);
          if (e.type === 'abilityUsed' && e.card) seen.add(getCard(e.card).name);
          if (e.type === 'cardCrafted') seen.add(getCard(e.card).name);
        }
        // Law 16.2.1
        for (const { tokens } of Object.values(s.board))
          expect(tokens.filter((t) => ['peaceful', 'militant'].includes(t.name)).length).toBeLessThan(2);
      };
      const game = playBots(realCardRules, autumnGame(factions, seed), seed, MAX_STEPS, { on });
      for (const k of game.kinds) kinds.add(k);
    }
  }
  // The rest is too rare to count on, and tested in diaspora.test.ts.
  for (const k of ['home', 'retaliate', 'negotiate', 'muster']) expect(kinds).toContain(`diaspora.${k}`);
  for (const k of ['settlers', 'agitators', 'militias', 'assimilationists', 'advocates'])
    expect(kinds).toContain(`frogs.${k}`);
  expect(kinds).toContain('card.draw');
  for (const x of ['Rally', 'Reconcile', 'Settle', 'Provoke', 'Retaliate', 'Integrate'])
    expect(seen).toContain(x);
  for (const x of ['Negotiations', 'Fears Come to Pass', 'Frog Partisans', 'Companions', 'Stewards'])
    expect(seen).toContain(x);
}, 60_000);

test('so do players of the practice faction', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const players = 2 + (seed % 3);
    const start = setUp(TOY_FACTIONS.slice(0, players), [seed, 2, 3, 4]);
    start.setup.targetScore = 10; // they score too slowly for more
    playBots(rules, start, seed, MAX_STEPS);
  }
});
