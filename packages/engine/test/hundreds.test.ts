import { describe, expect, test } from 'vitest';
import { factions } from '../src/factions/index.ts';
import type {
  ClearingId,
  FactionId,
  GameState,
  HundredsSummary,
  Item,
  Mood,
  Phase,
  Seat,
} from '../src/index.ts';
import { startBattle, warriorsAt } from '../src/kit.ts';
import { startOfGame } from '../src/rules/turn.ts';
import { autumnWorld, deal, loadDice, put, Scene } from './scene.ts';

/* The Autumn map. Fox 1, 6, 8, 10. Mouse 3, 5, 7, 11. Rabbit 2, 4, 9, 12. */
type Arrange = (s: GameState) => void;

/** From the start of a phase of one player's turn. The Hundreds sit in seat 0. */
const from = (phase: Phase, arrange: Arrange, others: FactionId[] = ['marquise'], turn: Seat = 0) =>
  new Scene(
    ['hundreds', ...others],
    (s) => {
      s.turn.seat = turn;
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    },
    undefined,
    autumnWorld,
  );
/** Straight into a battle in c6. */
const fight = (arrange: Arrange, attacker: Seat = 0, others: FactionId[] = ['marquise']) =>
  new Scene(
    ['hundreds', ...others],
    (s) => {
      s.turn.seat = attacker;
      arrange(s);
    },
    (c) => startBattle(c, attacker, attacker === 0 ? 1 : 0, 'c6'),
    autumnWorld,
  );
const feel = (s: GameState, mood: Mood) => {
  (s.seats[0] as { own: unknown }).own = { mood, looting: null };
};
const own = (s: GameState, ...items: Item[]) =>
  s.seats[0]?.items.push(
    ...items.map((item, i) => ({ id: `own-${item}-${i}`, item, exhausted: false, damaged: false })),
  );
const starting = (s: Scene, prefix: string) => s.options().filter((o) => o.startsWith(prefix));
const reason = (s: Scene, action: string) =>
  s.decision().unavailable.find((u) => u.action === action)?.reason;
const score = (s: Scene, seat: Seat = 0) => s.state.seats[seat]?.score;
const warriors = (s: Scene, at: ClearingId, seat: Seat = 0) => warriorsAt(s.g, at, seat);
const warlord = (s: Scene) => {
  const place = s.view(0).seats[0]?.champions?.[0]?.at;
  return place?.at === 'clearing' ? place.clearing : null;
};
const tokens = (s: Scene, at: ClearingId) => s.state.board[at]?.tokens.map((t) => t.name);
const summaryOf = (s: Scene) => s.view(null).seats[0]?.summary as HundredsSummary;
const hoard = (s: Scene) => s.state.seats[0]?.items.map((x) => x.item);
const mobs = (s: Scene) => Object.keys(s.state.board).filter((at) => tokens(s, at)?.includes('mob'));
const RUIN = 'c7';

const [FOX, FOX2, MOUSE] = ['anvil-fox-1', 'foxfolk-steel-fox-1', 'root-tea-mouse-1'] as const;

describe('setup', () => {
  test('law 14.3.1', () => {
    expect(factions.find((f) => f.id === 'hundreds')?.pieces).toMatchObject({
      warrior: { count: 20 },
      warlord: { kind: 'warrior', count: 1 },
      stronghold: { count: 6 },
      mob: { count: 5 },
    });
  });
  const begin = (others: FactionId[]) =>
    new Scene(
      ['hundreds', ...others],
      (x) => {
        x.stack = [
          { id: 0, kind: 'turn', step: 'begin', data: startOfGame },
          { id: 1, kind: 'setup', step: 'next', data: 0 },
        ];
        x.nextFrameId = 2;
      },
      undefined,
      autumnWorld,
    );
  test('law 14.3.2: opposite the Marquise, with the warlord, four warriors and a stronghold', () => {
    const s = begin(['marquise']);
    s.answer('keep:c1');
    while (s.asked[0]?.startsWith('1 marquise')) s.answer(s.options()[0] as string);
    expect(warlord(s)).toBe('c12');
    const placed = s.find('piecesPlaced').filter((e) => e.seat === 0 && e.at === 'c12');
    // The first Birdsong has recruited since.
    expect(placed.slice(0, 3)).toMatchObject([
      { name: 'warlord', count: 1 },
      { name: 'warrior', count: 4 },
      { name: 'stronghold', count: 1 },
    ]);
    expect(s.state.board.c12?.buildings).toContainEqual({ seat: 0, name: 'stronghold' });
    expect(summaryOf(s)).toMatchObject({ mood: 'stubborn' });
  });
  test('law 14.3.3: items under the ruins, once', () => {
    const alone = begin(['marquise']);
    alone.answer('keep:c1');
    while (alone.asked[0]?.startsWith('1 marquise')) alone.answer(alone.options()[0] as string);
    expect(alone.find('ruinsFilled')).toHaveLength(1);
    const both = begin(['vagabond']);
    both.answer(both.options()[0] as string).answer(both.options()[0] as string);
    expect(both.find('ruinsFilled')).toHaveLength(1);
  });
});

describe('birdsong', () => {
  test('law 14.4.1: mobs remove enemy buildings and tokens, but no warriors', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'warlord', 'c3');
      put(x, 0, 'mob', 'c6');
      put(x, 1, 'sawmill', 'c6');
      put(x, 1, 'wood', 'c6', 2);
      put(x, 1, 'warrior', 'c6', 2);
    });
    expect(score(s)).toBe(3);
    expect(warriors(s, 'c6', 1)).toBe(2);
    expect(s.state.board.c6?.buildings).toEqual([]);
    expect(tokens(s, 'c6')).toContain('mob');
  });
  test('law 14.4.1: and take the item from a ruin, which only then is known', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'warlord', 'c3');
      const ruin = x.board[RUIN]?.ruin;
      put(x, 0, 'mob', RUIN);
      if (!ruin) throw new Error('no ruin');
      ruin.items = [{ id: 'ruin-sword', item: 'sword' }];
    });
    expect(hoard(s)).toEqual(['sword']);
    expect(s.state.board[RUIN]?.ruin).toBeNull();
    // It counts for this turn's recruits.
    expect(warriors(s, 'c3')).toBe(3);
  });
  test('law 14.4.1: the mob die places one more, in a matching clearing next to a mob', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = from('birdsong', (x) => {
        x.rng = [seed, 1, 1, 1];
        put(x, 0, 'warlord', 'c3');
        put(x, 0, 'mob', 'c6');
      });
      const rolled = s.all.flatMap((e) =>
        e.type === 'faction' && e.event.type === 'mobRolled' ? [e.event] : [],
      );
      expect(rolled).toHaveLength(1);
      const where = s.asked[0] === '0 hundreds.spread' ? starting(s, 'mob:').map((o) => o.slice(4)) : mobs(s);
      const suits = s.view(null).clearings.filter((c) => where.includes(c.id) && c.id !== 'c6');
      for (const c of suits) expect(c.suit).toBe(rolled[0]?.suit);
    }
  });
  test('law 14.4.2: Prowess at the warlord, then one for each stronghold', () => {
    const s = from('birdsong', (x) => {
      own(x, 'tea', 'sword', 'hammer');
      put(x, 0, 'warlord', 'c3');
      put(x, 0, 'stronghold', 'c3');
      put(x, 0, 'stronghold', 'c6');
    });
    expect([warriors(s, 'c3'), warriors(s, 'c6')]).toEqual([1 + 3 + 1, 1]);
  });
  test('law 14.4.3: a warrior becomes the warlord, or without any the warlord comes anywhere', () => {
    const s = from('birdsong', (x) => {
      put(x, 0, 'warrior', 'c3', 2);
      put(x, 0, 'warrior', 'c6');
    });
    expect(s.options()).toEqual(['anoint:c3', 'anoint:c6']);
    s.answer('anoint:c3');
    expect(warlord(s)).toBe('c3');
    expect(warriors(s, 'c3')).toBe(2);
    expect(s.state.seats[0]?.supply).toMatchObject({ warrior: 18, warlord: 0 });
    const none = from('birdsong', () => {});
    expect(starting(none, 'anoint:')).toHaveLength(12);
  });
  test('law 14.4.4: another mood, whose item is not in the Hoard', () => {
    const s = from('birdsong', (x) => {
      own(x, 'boot', 'sword');
      put(x, 0, 'warlord', 'c3');
    });
    expect(s.asked).toEqual(['0 hundreds.mood']);
    expect(s.options()).toEqual(['bitter', 'grandiose', 'lavish', 'relentless', 'rowdy']);
    expect(summaryOf(s.answer('rowdy'))).toMatchObject({ mood: 'rowdy', draw: 2 });
  });
  test('law 14.4.4: they stay Lavish when nothing else is left', () => {
    const s = from('birdsong', (x) => {
      own(x, 'boot', 'bag', 'coins', 'hammer', 'tea', 'sword', 'crossbow');
      feel(x, 'lavish');
      put(x, 0, 'warlord', 'c3');
    });
    expect(s.asked).toEqual(['0 hundreds.lavish']);
  });
  test('law 14.7.4: two warriors for each item given up', () => {
    const s = from('birdsong', (x) => {
      own(x, 'boot', 'sword');
      put(x, 0, 'warlord', 'c3');
    }).answer('lavish');
    const before = warriors(s, 'c3');
    s.answer('remove:own-boot-0');
    expect(warriors(s, 'c3')).toBe(before + 2);
    expect(hoard(s)).toEqual(['sword']);
    expect(s.answer('end').asked).toEqual(['0 turn.action']);
  });
});

describe('the hoard', () => {
  const crafting = (...items: Item[]) =>
    from('daylight', (x) => {
      own(x, ...items);
      put(x, 0, 'stronghold', 'c6');
      put(x, 0, 'warlord', 'c6');
      deal(x, 0, FOX);
    }).answer(`craft:${FOX}:stronghold:c6:0`);
  test('law 14.2.3: keep a crafted item, or score its points', () => {
    const kept = crafting().answer('keep');
    expect([hoard(kept), score(kept)]).toEqual([['hammer'], 0]);
    const sold = crafting().answer('score');
    expect([hoard(sold), score(sold)]).toEqual([[], 2]);
    expect(sold.state.items.map((x) => x.item)).not.toContain('hammer');
  });
  test('law 14.2.4.1: one of five goes, for a point', () => {
    const s = crafting('tea', 'tea', 'sword', 'crossbow').answer('keep');
    expect(s.asked).toEqual(['0 hundreds.overflow']);
    // Two teas are the same.
    expect(s.options()).toHaveLength(4);
    s.answer('remove:own-sword-2');
    expect(hoard(s)?.toSorted()).toEqual(['crossbow', 'hammer', 'tea', 'tea']);
    expect(score(s)).toBe(1);
  });
  test('law 14.2.4.2', () => {
    const of = (...items: Item[]) => summaryOf(from('daylight', (x) => own(x, ...items))).hoard;
    expect(of()).toMatchObject({ command: { strength: 1 }, prowess: { strength: 1 } });
    expect(of('boot', 'bag', 'tea')).toMatchObject({ command: { strength: 2 }, prowess: { strength: 2 } });
    expect(of('boot', 'bag', 'coins')).toMatchObject({ command: { strength: 3 } });
    expect(of('boot', 'bag', 'coins', 'coins')).toMatchObject({ command: { strength: 4 } });
  });
  test('law 9.5.4: the Vagabond takes nothing from it for an aid', () => {
    const s = from(
      'daylight',
      (x) => {
        own(x, 'sword');
        put(x, 0, 'warlord', 'c6');
        put(x, 1, 'pawn', 'c6');
        x.seats[1]?.items.push({ id: 'boot', item: 'boot', exhausted: false, damaged: false });
        deal(x, 1, FOX);
      },
      ['vagabond'],
      1,
    ).answer(`aid:0:${FOX}`);
    expect(s.asked).not.toContain('1 vagabond.aid');
    expect(hoard(s)).toEqual(['sword']);
  });
});

describe('daylight', () => {
  const day = (mood: Mood = 'stubborn', more: Arrange = () => {}) =>
    from('daylight', (x) => {
      feel(x, mood);
      put(x, 0, 'warlord', 'c6');
      put(x, 0, 'warrior', 'c6', 3);
      deal(x, 0, FOX, FOX2);
      more(x);
    });
  test('law 14.5.2.1: with or without the warlord', () => {
    const s = day();
    const to = starting(s, 'move:c6:')[0]?.split(':')[2] as ClearingId;
    s.answer(`move:c6:${to}`, 2);
    expect([warriors(s, 'c6'), warriors(s, to), warlord(s)]).toEqual([2, 2, 'c6']);
    const led = day().answer(`move:c6:${to}:warlord`, 0);
    expect([warriors(led, 'c6'), warriors(led, to), warlord(led)]).toEqual([3, 1, to]);
  });
  test('law 14.5.2.3: a stronghold for a matching card in a clearing they rule', () => {
    const s = day();
    expect(starting(s, 'build:').toSorted()).toEqual([`build:c6:${FOX}`, `build:c6:${FOX2}`].toSorted());
    s.answer(`build:c6:${FOX}`);
    expect(s.state.board.c6?.buildings).toContainEqual({ seat: 0, name: 'stronghold' });
    expect(s.state.discard).toEqual([FOX]);
    // One Command is used up, so it is time to advance.
    expect(summaryOf(s).day).toEqual({ step: 'prowess', left: 1 });
  });
  test('law 14.5.3: move with the warlord, then battle there', () => {
    const s = day('rowdy', (x) => {
      put(x, 1, 'warrior', 'c3');
      put(x, 1, 'warrior', 'c5');
      put(x, 1, 'warrior', 'c11');
      put(x, 1, 'warrior', 'c2');
    }).answer('end');
    expect(s.options().every((o) => o === 'end' || o.endsWith(':warlord'))).toBe(true);
    const o = s.decision().options.find((x) => x.to?.at === 'clearing' && warriors(s, x.to.clearing, 1) > 0);
    if (!o) return expect(o).toBeDefined();
    s.answer(o.id, 3);
    expect(s.asked).toEqual(['0 hundreds.advance']);
    s.answer(starting(s, 'battle:')[0] as string);
    expect(s.find('battleStarted')).toHaveLength(1);
  });
  test('law 14.5.3: a battle alone is an advance too', () => {
    const s = day('rowdy', (x) => put(x, 1, 'warrior', 'c6')).answer('end');
    s.answer('battle:c6:1');
    while (!s.asked.includes('0 turn.action')) s.answer(s.options().at(-1) as string);
    expect(summaryOf(s).day).toEqual({ step: 'prowess', left: 0 });
  });
  test('law 14.7.2: Grandiose turns the two steps around', () => {
    const s = day('grandiose');
    expect(summaryOf(s).day).toEqual({ step: 'prowess', left: 1 });
    expect(summaryOf(s.answer('end')).day).toEqual({ step: 'command', left: 1 });
  });
  test('law 14.7.5: Relentless adds a move or a battle after both', () => {
    const arrange: Arrange = (x) => {
      for (const at of ['c2', 'c3', 'c5', 'c11']) put(x, 1, 'warrior', at, 2);
      loadDice(x, 0, 0);
    };
    const s = day('relentless', arrange).answer('end');
    const o = s.decision().options.find((x) => x.to?.at === 'clearing' && warriors(s, x.to.clearing, 1) > 0);
    s.answer(o?.id as string, 3);
    s.answer(starting(s, 'battle:')[0] as string);
    expect(s.asked).toEqual(['0 hundreds.advance']);
    expect(s.decision().lawRef).toBe('14.7.5');
    expect(starting(s, 'move:').length).toBeGreaterThan(0);
    s.answer('stop');
    expect(s.asked).toEqual(['0 turn.action']);
  });
  test('without a warlord there is no advance', () => {
    const s = from('daylight', (x) => {
      put(x, 0, 'warrior', 'c6', 3);
      deal(x, 0, FOX);
    }).answer('end');
    expect(reason(s, 'move')).toMatch(/not on the map/);
  });
});

describe('the warlord', () => {
  test('law 14.2.2: a Favor removes everything but the warlord', () => {
    const s = from(
      'daylight',
      (x) => {
        put(x, 0, 'warlord', 'c6');
        put(x, 0, 'warrior', 'c6', 3);
        put(x, 0, 'mob', 'c6');
        for (const at of ['c1', 'c8', 'c10']) put(x, 1, 'workshop', at);
        deal(x, 1, 'favor-of-the-foxes-fox-1');
      },
      ['marquise'],
      1,
    );
    s.answer(starting(s, 'craft:')[0] as string);
    expect(warriors(s, 'c6')).toBe(1);
    expect(warlord(s)).toBe('c6');
    expect(tokens(s, 'c6')).toEqual([]);
  });
  test('law 14.2.2 with 9.5.6: nobody strikes the warlord, who still guards the buildings', () => {
    const strike = (followers: number) =>
      from(
        'daylight',
        (x) => {
          put(x, 0, 'warlord', 'c6');
          put(x, 0, 'stronghold', 'c6');
          if (followers > 0) put(x, 0, 'warrior', 'c6', followers);
          put(x, 1, 'pawn', 'c6');
          x.seats[1]?.items.push({ id: 'bow', item: 'crossbow', exhausted: false, damaged: false });
        },
        ['vagabond'],
        1,
      );
    expect(starting(strike(1), 'strike:')).toEqual(['strike:0:warrior']);
    expect(starting(strike(0), 'strike:')).toEqual([]);
  });
  test('FAQ on 14.2.2: the Hundreds choose whether a hit takes the warlord', () => {
    const s = fight((x) => {
      feel(x, 'rowdy');
      put(x, 0, 'warlord', 'c6');
      put(x, 0, 'warrior', 'c6', 2);
      put(x, 1, 'warrior', 'c6', 3);
      loadDice(x, 2, 2);
    });
    expect(s.asked).toEqual(['0 battle.hits']);
    s.answer('take', { '0:warrior:warlord': 1, '0:warrior:warrior': 1 });
    expect(warlord(s)).toBeNull();
    expect(warriors(s, 'c6')).toBe(1);
    expect(s.state.seats[0]?.supply).toMatchObject({ warlord: 1, warrior: 19 });
  });
});

describe('moods in battle', () => {
  const arrange =
    (mood: Mood, dice: [number, number], more: Arrange = () => {}): Arrange =>
    (x) => {
      feel(x, mood);
      put(x, 0, 'warlord', 'c6');
      put(x, 0, 'warrior', 'c6', 4);
      put(x, 1, 'warrior', 'c6', 4);
      more(x);
      loadDice(x, ...dice);
    };
  test('law 14.7.8: Wrathful, only as the attacker', () => {
    const attack = fight(arrange('wrathful', [0, 0]));
    expect(warriors(attack, 'c6', 1)).toBe(3);
    const defend = fight(arrange('wrathful', [0, 0]), 1);
    expect(warriors(defend, 'c6', 1)).toBe(4);
  });
  test('law 14.7.7: Stubborn ignores the first hit, on either side', () => {
    const s = fight(arrange('stubborn', [1, 1]));
    expect([warriors(s, 'c6'), warriors(s, 'c6', 1)]).toEqual([5, 3]);
    expect(s.find('hitsCounted')[0]?.hits).toEqual({ attacker: 1, defender: 0 });
    expect(warriors(fight(arrange('stubborn', [1, 1]), 1), 'c6')).toBe(5);
  });
  test('law 14.7.7: also one of an ambush, and then no other', () => {
    const s = fight(
      arrange('stubborn', [1, 1], (x) => {
        deal(x, 1, 'ambush-fox-1');
      }),
    ).answer('ambush:ambush-fox-1', undefined, 1);
    while (!s.asked.includes('0 battle.hits')) s.answer('decline');
    // One of two hits is left.
    s.answer('take', { '0:warrior:warrior': 1 });
    s.answer('take', { '0:warrior:warrior': 1 });
    expect(warriors(s, 'c6')).toBe(3);
  });
  test('law 14.7: none of it away from the warlord', () => {
    const s = fight((x) => {
      feel(x, 'stubborn');
      put(x, 0, 'warlord', 'c3');
      put(x, 0, 'warrior', 'c6', 4);
      put(x, 1, 'warrior', 'c6', 4);
      loadDice(x, 1, 1);
    });
    expect(warriors(s, 'c6')).toBe(3);
  });
  test('law 14.7.1: Bitter turns mobs nearby into warriors before the roll', () => {
    const s = fight(
      arrange('bitter', [0, 0], (x) => {
        put(x, 0, 'mob', 'c6');
        put(x, 0, 'mob', 'c3');
        put(x, 0, 'mob', 'c1');
      }),
    );
    expect(s.asked).toEqual(['0 battle.effect']);
    const mobsUsed = s.options().length - 1;
    for (let i = 0; i < mobsUsed; i++) s.answer(s.options()[0] as string);
    expect(warriors(s, 'c6')).toBe(5 + mobsUsed);
    expect(mobs(s)).toHaveLength(3 - mobsUsed);
    expect(mobs(s)).not.toContain('c6');
  });
});

describe('law 14.2.5: looters', () => {
  const raid = (dice: [number, number], enemies = 1, hasCard = false) =>
    fight((x) => {
      if (hasCard) deal(x, 1, 'ambush-fox-1');
      feel(x, 'rowdy');
      put(x, 0, 'warlord', 'c6');
      put(x, 0, 'warrior', 'c6', 3);
      put(x, 1, 'warrior', 'c6', enemies);
      x.seats[1]?.items.push({ id: 'their-boot', item: 'boot', exhausted: false, damaged: false });
      loadDice(x, ...dice);
    });
  test('no rolled hits, and an item at the end', () => {
    const s = raid([3, 0]);
    expect(s.asked).toEqual(['0 hundreds.loot']);
    s.answer('loot');
    expect(warriors(s, 'c6', 1)).toBe(1);
    expect(s.asked).toEqual(['0 hundreds.spoils']);
    s.answer('take:their-boot');
    expect(hoard(s)).toEqual(['boot']);
    expect(s.state.seats[1]?.items).toEqual([]);
    expect(s.state.seats[0]?.own).toMatchObject({ looting: null });
  });
  test('everyone sees why they roll no hits', () => {
    const s = raid([3, 0], 1, true).answer('loot');
    expect(s.view(null).battle).toMatchObject({
      stage: 'ambush',
      most: { attacker: 0, defender: 1 },
      stoppedBy: { attacker: 'Looters' },
    });
    expect(raid([3, 0], 1, true).answer('fight').view(null).battle?.stoppedBy).toBeUndefined();
  });
  test('nothing without ruling the clearing, or without saying so', () => {
    const lost = raid([0, 0], 6).answer('loot');
    expect(lost.asked).toEqual(['0 idle']);
    expect(lost.state.seats[0]?.own).toMatchObject({ looting: null });
    const plain = raid([3, 0]).answer('fight');
    expect(warriors(plain, 'c6', 1)).toBe(0);
    expect(hoard(plain)).toEqual([]);
  });
  test('never from the Vagabond', () => {
    const s = fight(
      (x) => {
        put(x, 0, 'warrior', 'c6', 3);
        put(x, 1, 'pawn', 'c6');
        x.seats[1]?.items.push({ id: 'their-boot', item: 'boot', exhausted: false, damaged: false });
        loadDice(x, 0, 0);
      },
      0,
      ['vagabond'],
    );
    expect(s.asked).not.toContain('0 hundreds.loot');
    expect(s.state.seats[1]?.items).toHaveLength(1);
  });
});

describe('evening', () => {
  test('law 14.6.1: a mob for a matching card where they have a warrior', () => {
    const s = from('evening', (x) => {
      put(x, 0, 'warlord', 'c6');
      put(x, 0, 'warrior', 'c3');
      deal(x, 0, FOX, FOX2, MOUSE);
    });
    expect(starting(s, 'incite:').map((o) => o.split(':')[1])).toEqual(['c3', 'c6', 'c6']);
    s.answer(`incite:c6:${FOX}`);
    expect(mobs(s)).toEqual(['c6']);
    expect(starting(s, 'incite:')).toEqual([`incite:c3:${MOUSE}`]);
  });
  test('law 14.7.3: Jubilant rolls up to four times, at the warlord only', () => {
    const arrange: Arrange = (x) => {
      feel(x, 'jubilant');
      put(x, 0, 'warlord', 'c6');
      put(x, 0, 'warrior', 'c3');
      deal(x, 0, FOX, MOUSE);
    };
    expect(from('evening', arrange).answer(`incite:c3:${MOUSE}`).asked).toEqual(['0 turn.action']);
    const s = from('evening', arrange).answer(`incite:c6:${FOX}`);
    let rolls = 0;
    while (s.asked[0] !== '0 turn.action') {
      if (s.asked[0] === '0 hundreds.jubilant') rolls++;
      s.answer(s.options()[0] as string);
    }
    expect(rolls).toBeGreaterThan(0);
    expect(rolls).toBeLessThanOrEqual(4);
  });
  test('law 14.6.2: clearings they rule without any enemy piece', () => {
    const s = from('evening', (x) => {
      put(x, 0, 'warlord', 'c6');
      put(x, 0, 'warrior', 'c3', 3);
      put(x, 0, 'warrior', 'c4');
      put(x, 0, 'warrior', 'c2', 2);
      put(x, 1, 'wood', 'c2');
      deal(x, 0, FOX);
    });
    expect(summaryOf(s)).toMatchObject({ oppressed: ['c3', 'c4', 'c6'], points: 2 });
    s.answer('end');
    expect(score(s)).toBe(2);
  });
  test('law 14.6.2: points by the number of clearings', () => {
    const points = [1, 2, 3, 4, 5, 6, 7].map((n) =>
      score(
        from('evening', (x) => {
          for (let i = 1; i <= n; i++) put(x, 0, 'warrior', `c${i}`);
        }),
      ),
    );
    expect(points).toEqual([1, 1, 2, 2, 3, 4, 4]);
  });
  test('law 14.7.6: Rowdy draws one more, or two in a crowd', () => {
    const drawn = (mood: Mood, enemies: number) =>
      from('evening', (x) => {
        feel(x, mood);
        put(x, 0, 'warlord', 'c6');
        if (enemies > 0) put(x, 1, 'warrior', 'c6', enemies);
      }).state.hands[0]?.length;
    expect([drawn('stubborn', 3), drawn('rowdy', 2), drawn('rowdy', 3)]).toEqual([1, 2, 3]);
  });
});

test('others are told that a mob will remove what they build', () => {
  const s = from(
    'daylight',
    (x) => {
      put(x, 0, 'mob', 'c6');
      put(x, 1, 'warrior', 'c6', 3);
      put(x, 1, 'wood', 'c6', 3);
    },
    ['marquise'],
    1,
  );
  const build = s.decision().options.find((o) => o.id === 'build:sawmill:c6');
  expect(build?.consequences?.join()).toMatch(/mob/);
});
