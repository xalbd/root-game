import { describe, expect, test } from 'vitest';
import type { Character } from '../../src/factions/vagabond/board.ts';
import { battleOptions, startBattle, warriorsAt } from '../../src/kit.ts';
import { forecastFor } from '../../src/rules/inBattle.ts';
import { mayMove, whatForbidsPlacing } from '../../src/rules/queries.ts';
import { revealsNothing } from '../../src/view.ts';
import { autumnWorld, deal, loadDice, put, type Scene, Scene as Table } from '../scene.ts';
import {
  daylight,
  during,
  itemsOf,
  offered,
  paramOf,
  refused,
  type Start,
  scoreOf,
  statusOf,
  summaryOf,
  visiting,
} from './table.ts';

/** Law 26.4 to 26.12. The first three characters are with the other actions. */

const count = (s: Scene, at: string, seat: number) => warriorsAt(s.g, at, seat);

describe('law 26.4.2: the Vagrant', () => {
  const start: Start = {
    character: 'vagrant',
    at: 'b2',
    items: ['torch', 'boot'],
    others: ['marquise', 'eyrie'],
    also(x) {
      loadDice(x, 2, 1);
      put(x, 1, 'warrior', 'b2', 2);
      put(x, 2, 'warrior', 'b2');
      put(x, 2, 'roost', 'b2');
    },
  };
  test('forces anybody here to attack anybody here, also themselves', () => {
    const s = daylight(start);
    expect(offered(s, 'instigate')).toEqual(['instigate:0', 'instigate:1', 'instigate:2']);
    s.answer('instigate:1');
    expect(s.options()).toEqual(['battle:b2:0', 'battle:b2:2', 'back']);
    expect(itemsOf(s)).toEqual(['torch', 'boot']);
    s.answer('back');
    expect(itemsOf(s)).toEqual(['torch', 'boot']);
  });
  test('scores for buildings and tokens, and nobody turns hostile for warriors', () => {
    const s = daylight(start).answer('instigate:1').answer('battle:b2:2');
    expect(itemsOf(s)).toEqual(['torch:e', 'boot']);
    expect([count(s, 'b2', 1), count(s, 'b2', 2)]).toEqual([1, 0]);
    expect(s.state.board.b2?.buildings).toEqual([]);
    expect([scoreOf(s, 0), scoreOf(s, 1)]).toEqual([1, 0]);
    refused(s, 'instigate', /torch/, '26.4.2');
  });
  test('needs somebody who could attack', () => {
    refused(daylight({ ...start, at: 'c3', items: ['torch'] }), 'instigate', /Nobody/, '26.4.2');
  });
});

describe('law 26.5.2: the Arbiter', () => {
  const battle = (items: string[], at = 'b2') =>
    during(
      {
        character: 'arbiter',
        at,
        items,
        others: ['marquise', 'eyrie'],
        also(x) {
          loadDice(x, 3, 3);
          put(x, 1, 'warrior', 'b2', 4);
          put(x, 2, 'warrior', 'b2');
        },
      },
      (c) => startBattle(c, 1, 2, 'b2'),
    );
  const dealt = (s: Scene) => s.find('diceRolled')[0]?.hits.defender.capped;
  test('lends undamaged swords to the defender, for a point', () => {
    const s = battle(['sword1', 'sword2:e', 'sword3:d']);
    expect(forecastFor(s.g, 1, 2, 'b2')?.enlists).toEqual([{ seat: 0, rolled: 3 }]);
    expect([s.decision().seat, s.options()]).toEqual([2, ['enlist:0', 'done']]);
    s.answer('enlist:0');
    expect([scoreOf(s), dealt(s)]).toEqual([1, 3]);
    expect(itemsOf(s)).toEqual(['sword1', 'sword2:e', 'sword3:d']);
  });
  test('need not be asked for', () => {
    const s = battle(['sword']).answer('done');
    expect([scoreOf(s), dealt(s)]).toEqual([0, 1]);
  });
  test('only where the battle is, and never in their own', () => {
    expect(battle(['sword'], 'a1').all.some((e) => e.type === 'diceRolled')).toBe(true);
    const own = visiting(
      { character: 'arbiter', at: 'b2', items: ['sword'], also: (x) => put(x, 0, 'warrior', 'b2') },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
    expect(own.asked.some((a) => a.includes('battle.effect'))).toBe(false);
  });
});

describe('law 26.6.2: the Scoundrel', () => {
  const burn = () =>
    daylight({
      character: 'scoundrel',
      at: 'b2',
      items: ['torch', 'boot1', 'boot2'],
      others: ['marquise', 'eyrie'],
      also(x) {
        put(x, 1, 'warrior', 'b2', 3);
        put(x, 1, 'sawmill', 'b2');
        put(x, 2, 'roost', 'b2');
        put(x, 1, 'warrior', 'a1', 3);
      },
    }).answer('scorch');
  test('removes all enemy pieces, and the torch stays', () => {
    const s = burn();
    expect(count(s, 'b2', 1)).toBe(0);
    expect(s.state.board.b2?.buildings).toEqual([]);
    expect(itemsOf(s)).toEqual(['boot1', 'boot2']);
    expect(statusOf(s, 1)).toBe('hostile');
    expect(s.view(null).scorched).toEqual(['b2']);
  });
  test('nothing can be placed or moved there, and they cannot come back', () => {
    const s = burn();
    expect(mayMove(s.g, 1, 'a1', 'b2')).toBe(false);
    expect(whatForbidsPlacing(s.g, 1, 'b2')?.lawRef).toBe('26.6.2');
    s.answer('move:a2');
    expect(offered(s, 'move')).not.toContain('move:b2');
    expect(offered(s, 'move').length).toBeGreaterThan(0);
  });
});

describe('law 26.7.2: the Adventurer', () => {
  const start: Start = {
    character: 'adventurer',
    at: 'a1',
    items: ['tea', 'hammer', 'torch', 'boot:e'],
    quests: ['errand-fox'],
  };
  test('uses any item as the missing one, which is damaged, once per turn', () => {
    const s = daylight(start);
    expect(offered(s, 'quest')).toEqual([]);
    const [id = ''] = offered(s, 'improvise');
    expect(offered(s, 'improvise')).toHaveLength(2);
    expect(paramOf(s, id)).toMatchObject({ size: 1, of: ['hammer', 'torch'] });
    s.answer(id, ['hammer']);
    expect(itemsOf(s)).toEqual(['tea:e', 'hammer:ed', 'torch', 'boot:e']);
    expect([scoreOf(s), summaryOf(s).quests.done]).toEqual([1, ['errand-fox']]);
    refused(s, 'improvise', /this turn/, '26.7.2');
  });
  test('needs one of the two real items', () => {
    refused(daylight({ ...start, items: ['hammer', 'torch'] }), 'improvise', /one of the two/, '26.7.2');
  });
  test('two swords take one sword and something else', () => {
    const s = daylight({ ...start, at: 'a2', items: ['sword', 'hammer'], quests: ['expel-bandits-mouse'] });
    expect(offered(s, 'improvise')).toHaveLength(2);
  });
});

describe('law 26.8.2: the Harrier', () => {
  const start: Start = {
    character: 'harrier',
    at: 'a1',
    items: ['torch1', 'torch2'],
    relations: { 1: 'hostile' },
    also: (x) => put(x, 1, 'warrior', 'c3'),
  };
  test('glides anywhere without boots, also from a forest', () => {
    const s = daylight(start);
    expect(offered(s, 'glide')).toHaveLength(8);
    s.answer('glide:c3');
    expect([s.state.pawns[0], itemsOf(s)]).toEqual([
      { at: 'clearing', clearing: 'c3' },
      ['torch1:e', 'torch2'],
    ]);
    expect(offered(daylight({ ...start, forest: 'west' }), 'glide')).toHaveLength(9);
  });
});

describe('law 26.9.2: the Ronin', () => {
  const battle = (items: string[]) =>
    during(
      {
        character: 'ronin',
        at: 'b2',
        items,
        also(x) {
          loadDice(x, 0, 0);
          put(x, 1, 'warrior', 'b2', 3);
        },
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
  test('exhausts a sword after the roll for one more hit, once', () => {
    const s = battle(['sword1', 'sword2']);
    expect([s.decision().kind, s.options().length]).toEqual(['battle.effect', 2]);
    s.answer(s.options()[0] ?? '');
    expect([count(s, 'b2', 1), itemsOf(s)]).toEqual([2, ['sword1:e', 'sword2']]);
    expect(s.decision().kind).not.toBe('battle.effect');
  });
  test('needs a sword that is face up', () => {
    expect(battle(['sword:e']).asked.some((a) => a.includes('battle.effect'))).toBe(false);
  });
  test('also as the defender', () => {
    const s = visiting(
      {
        character: 'ronin',
        at: 'b2',
        items: ['sword'],
        also(x) {
          loadDice(x, 0, 0);
          put(x, 0, 'warrior', 'b2', 3);
        },
      },
      (c) => startBattle(c, 0, 1, 'b2'),
    );
    expect([s.decision().seat, s.decision().kind]).toEqual([1, 'battle.effect']);
  });
});

describe('law 26.10.2: the Cheat', () => {
  test('any two items do for a quest, which goes back into the deck, once per turn', () => {
    const s = daylight({
      character: 'cheat',
      at: 'a1',
      items: ['hammer', 'bag', 'torch'],
      quests: ['errand-fox', 'fundraising-fox'],
      also: (x) => x.seats[0]?.piles.questDeck?.push('escort-mouse'),
    });
    expect(paramOf(s, 'con:errand-fox:points')).toMatchObject({ size: 2 });
    s.answer('con:errand-fox:points', ['hammer', 'bag']);
    expect([scoreOf(s), itemsOf(s)]).toEqual([1, ['hammer:e', 'bag:e', 'torch']]);
    expect(summaryOf(s).quests).toEqual({ open: ['fundraising-fox', 'escort-mouse'], done: [] });
    expect(s.state.seats[0]?.piles.questDeck).toEqual(['errand-fox']);
    expect(revealsNothing(s.state, 0, s.events)).toBe(false);
    refused(s, 'con', /this turn/, '26.10.2');
  });
});

describe('law 26.11.2: the Gladiator', () => {
  test('damages an item to remove a warrior and draw a card, without hostility, as often as there are items', () => {
    const s = daylight({
      character: 'gladiator',
      at: 'b2',
      items: ['hammer', 'boot'],
      also: (x) => put(x, 1, 'warrior', 'b2', 3),
    });
    const [id = ''] = offered(s, 'duel');
    s.answer(id, ['boot']);
    expect([count(s, 'b2', 1), itemsOf(s), s.state.hands[0]?.length]).toEqual([2, ['hammer', 'boot:ed'], 1]);
    expect([statusOf(s), scoreOf(s)]).toEqual(['indifferent', 0]);
    s.answer(id);
    expect(count(s, 'b2', 1)).toBe(1);
    refused(s, 'duel', /item/, '26.11.2');
  });
});

describe('law 26.12.2: the Jailor', () => {
  const jail = ({ also, ...more }: Partial<Start>) =>
    daylight({
      character: 'jailor',
      at: 'a1',
      items: ['boot:e'],
      hand: ['make-sword-1'],
      ...more,
      also(x) {
        Object.assign(x.seats[0] as object, { score: 5 });
        also?.(x);
      },
    });
  const points = (s: Scene) => s.find('scored').map((e) => [e.points, e.reason]);

  test('a matching card counts as any item, for a point, once per turn', () => {
    const s = jail({ also: (x) => put(x, 1, 'warrior', 'a1', 2) });
    expect(offered(s, 'coerce')).toEqual(['coerce:make-sword-1']);
    s.answer('coerce:make-sword-1');
    expect(s.state.hands[0]).toEqual(['make-sword-1']);
    // A boot to move, a sword to fight, a crossbow to strike, a hammer to repair.
    const kinds = new Set(s.decision().options.map((o) => o.action));
    expect(kinds).toEqual(new Set(['move', 'battle', 'strike', 'back']));
    expect(s.decision().options.every((o) => o.action === 'back' || o.costs?.length === 1)).toBe(true);
    s.answer('back');
    s.answer('coerce:make-sword-1').answer('boot:move:b1');
    expect(s.state.pawns[0]).toEqual({ at: 'clearing', clearing: 'b1' });
    expect([s.state.hands[0], s.state.discard, itemsOf(s)]).toEqual([[], ['make-sword-1'], ['boot:e']]);
    expect(s.state.seats[0]?.own).not.toHaveProperty('coerced');
    expect(points(s)).toEqual([[-1, 'Coerce']]);
    refused(s, 'coerce', /this turn/, '26.12.2');
  });
  test('together with real items', () => {
    const s = jail({ items: ['tea'], quests: ['errand-fox'] });
    s.answer('coerce:make-sword-1').answer('boot:quest:errand-fox:points');
    expect([itemsOf(s), summaryOf(s).quests.done]).toEqual([['tea:e'], ['errand-fox']]);
    // A point for the quest and one less for the card.
    expect(scoreOf(s)).toBe(5);
    expect(points(s).map(([n]) => n)).toEqual([1, -1]);
  });
  test('crafts, repairs and aids', () => {
    const craft = jail({ hand: ['make-sword-1', 'make-tea-2', 'make-tea-1'] });
    craft.answer('coerce:make-sword-1');
    expect(craft.options().filter((o) => o.startsWith('hammer:')).length).toBeGreaterThan(0);
    const repair = jail({ items: ['boot:d'] }).answer('coerce:make-sword-1');
    repair.answer(repair.options().find((o) => o.startsWith('hammer:repair')) ?? '');
    expect(itemsOf(repair)).toEqual(['boot']);
    const aid = jail({
      hand: ['make-sword-1', 'armorers-1'],
      also: (x) => put(x, 1, 'warrior', 'a1'),
    }).answer('coerce:make-sword-1');
    const id = aid.options().find((o) => o.includes(':aid')) ?? '';
    aid.answer(id);
    expect(aid.state.hands[1]).toEqual(['armorers-1']);
  });
  test('not in a forest, and not with a card of another suit', () => {
    refused(jail({ forest: 'west' }), 'coerce', /forest/, '26.12.2');
    refused(jail({ at: 'c1' }), 'coerce', /matches/, '26.12.2');
  });
  test('pays for services of the Riverfolk', () => {
    const s = new Table(
      ['riverfolk', 'vagabond', 'marquise'],
      (x) => {
        Object.assign(x.seats[0]?.own as object, { costs: { card: 2, boats: 1, mercenaries: 1 } });
        Object.assign(x.seats[1]?.own as object, { character: 'jailor' satisfies Character });
        x.pawns[1] = { at: 'clearing', clearing: 'c1' };
        x.seats[1]?.items.push({ id: 'torch', item: 'torch', exhausted: false, damaged: false });
        deal(x, 0, 'anvil-fox-1');
        deal(x, 1, 'foxfolk-steel-fox-1');
        Object.assign(x.seats[1] as object, { score: 5 });
        x.turn.seat = 1;
        x.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase: 'birdsong', since: 0 } }];
      },
      undefined,
      autumnWorld,
    );
    expect(s.options()).toEqual(['buy-boats', 'coerce:foxfolk-steel-fox-1', 'continue']);
    s.answer('coerce:foxfolk-steel-fox-1');
    expect(s.options()).toEqual(['buy-card:anvil-fox-1', 'buy-boats']);
    s.answer('buy-card:anvil-fox-1');
    expect(s.state.hands[1]).toEqual(['anvil-fox-1']);
    expect(s.find('itemsChanged')[0]).toMatchObject({ ids: ['torch'], exhausted: true });
    expect(points(s)).toEqual([[-1, 'Coerce']]);
  });
});

test('law 4.3: the options for the Vagrant are those of the attacker', () => {
  const s = daylight({
    character: 'vagrant',
    at: 'a1',
    items: ['torch'],
    also: (x) => put(x, 1, 'warrior', 'a1'),
  });
  expect(battleOptions(s.g, 1).map((o) => o.target)).toEqual([0]);
});
