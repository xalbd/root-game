import { describe, expect, test } from 'vitest';
import type { FactionId, GameState, HeldItem, Item } from '../../src/index.ts';
import { STANDARD, setUp, startSession } from '../../src/index.ts';
import { startBattle } from '../../src/kit.ts';
import { removeAllEnemies } from '../../src/rules/pieces.ts';
import { autumnWorld, deal, loadDice, Scene } from '../scene.ts';
import { acts, phase, type Situation, setScore } from './table.ts';

const BOT = 'clockwork-vagabot';
const [FOX, RABBIT, MOUSE] = ['tax-collector-fox-1', 'command-warren-rabbit-1', 'scouting-party-mouse-1'];
/** `u` for an item face up, `x` for an exhausted one, `d` for a damaged one, and `D` for one that is both. */
const itemsFrom = (signs: string): HeldItem[] =>
  [...signs].map((sign, i) => ({
    id: `i${i}`,
    item: 'boot' as Item,
    exhausted: 'xD'.includes(sign),
    damaged: 'dD'.includes(sign),
  }));
type Extra = { items: string; at?: string; character?: string; quest?: string };
const pose =
  (seat: number, { items, at = 'c1', character = 'arbiter', quest = 'errand-fox' }: Extra) =>
  (s: GameState) => {
    const bot = s.seats[seat];
    if (!bot) return;
    bot.items = itemsFrom(items);
    bot.own = { character, covered: {} };
    bot.piles.quests = [quest];
    bot.piles.questDeck = ['guard-duty-mouse', 'errand-rabbit'];
    const hidden = [{ id: 'ruin-bag', item: 'bag' as Item }];
    for (const place of Object.values(s.board)) if (place.ruin) place.ruin = { items: hidden };
    s.pawns[seat] = /^c\d/.test(at) ? { at: 'clearing', clearing: at } : { at: 'forest', forest: at };
  };
const vagabot = (name: 'birdsong' | 'daylight' | 'evening', x: Omit<Situation, 'bot'> & Extra) =>
  phase(name, {
    bot: BOT,
    others: ['eyrie'],
    ...x,
    also: (s) => {
      pose(0, x)(s);
      x.also?.(s);
    },
  });
const signs = (s: { state: GameState }) =>
  s.state.seats[0]?.items
    .map((x) => (x.damaged ? (x.exhausted ? 'D' : 'd') : x.exhausted ? 'x' : 'u'))
    .join('');

describe('rootbotics 7: Vagabot', () => {
  test('7.3: a random forest with the most clearings, a quest and four items, or three for the Tinker', () => {
    const start = (character: string) => {
      const clockwork = { [BOT]: { level: 'default' as const, traits: [], character } };
      return startSession(setUp([BOT, 'riverfolk'], [1, 2, 3, 4], { ...STANDARD, clockwork })).state;
    };
    const thief = start('thief');
    expect(thief.seats[0]?.items).toHaveLength(4);
    expect(thief.seats[0]?.piles.quests).toHaveLength(1);
    expect(thief.pawns[0]).toEqual({ at: 'forest', forest: 'C' });
    expect(start('tinker').seats[0]?.items).toHaveLength(3);
  });
  test('7.4.3: with two undamaged items he slips into a forest and rests', () => {
    const s = vagabot('birdsong', { items: 'uuddd', deck: [FOX], at: 'c5' });
    s.answer('reveal');
    expect(s.options()).toEqual(['slip:B', 'slip:D']);
    s.answer('slip:D');
    expect(s.state.pawns[0]).toEqual({ at: 'forest', forest: 'D' });
    expect(s.state.seats[0]?.own).toMatchObject({ slippedIn: s.state.turn.number });
  });
  test('7.5.1: goes to the nearest ruin for an item a move, and explores it for one more', () => {
    const s = vagabot('daylight', { items: 'uuuuu', order: FOX, at: 'c1' });
    expect(s.options()).toEqual(['move:c4']);
    s.answer('move:c4');
    s.answer('explore:c4');
    expect(signs(s)).toBe('xxuuuu');
    expect(s.state.board.c4?.ruin).toBeNull();
    expect(s.state.seats[0]?.score).toBe(0);
  });
  test('7.5: he moves even without an item left to explore with', () => {
    expect(acts(vagabot('daylight', { items: 'u', order: FOX, at: 'c1' }))).toEqual(['move:c4']);
  });
  test('7.5.2: any two items for a quest, for one point, and a new one', () => {
    const s = vagabot('daylight', { items: 'uu', order: MOUSE, at: 'c1' });
    expect(acts(s)).toEqual(['quest:0']);
    expect(s.state.seats[0]?.score).toBe(1);
    expect(s.state.seats[0]?.piles.questsDone).toEqual(['errand-fox']);
    expect(s.state.seats[0]?.piles.quests).toHaveLength(1);
  });
  test('Adventurer: one battle, and the rest for quests; Questing: two points for a quest', () => {
    const s = vagabot('daylight', {
      items: 'uuuuu',
      order: FOX,
      at: 'c6',
      pieces: [{}, { warrior: { c6: 5 } }],
      choice: { traits: ['adventurer'] },
      also: (x) => loadDice(x, 0, 0),
    });
    expect(acts(s)).toEqual(['explore:c6', 'battle:c6', 'quest:0', expect.stringMatching(/^(move|quest)/)]);
    const quest = vagabot('daylight', {
      items: 'uu',
      order: MOUSE,
      at: 'c1',
      choice: { traits: ['questing'] },
    });
    acts(quest);
    expect(quest.state.seats[0]?.score).toBe(2);
  });
  const crafted =
    (seat: number, ...items: Item[]) =>
    (x: GameState) => {
      const owner = x.seats[seat];
      if (owner)
        owner.items = items.map((item, i) => ({ id: `c${i}`, item, exhausted: false, damaged: false }));
    };
  test('7.5.3: aids whoever has items and the fewest points, for all that they have', () => {
    const aid = (traits: string[], items = 'uuuu') => {
      const s = vagabot('daylight', {
        others: ['eyrie', 'alliance'],
        items,
        order: MOUSE,
        at: 'c3',
        quest: 'none',
        pieces: [{}, { warrior: { c3: 1 } }, { sympathy: { c3: 1 } }],
        choice: { traits },
        also: (x) => {
          crafted(1, 'tea', 'bag')(x);
          setScore(x, 2, 5);
        },
      });
      expect(s.options()).toEqual(['aid:1']);
      s.answer('aid:1');
      const [bot, target] = s.state.seats;
      return [bot?.score, bot?.items.length, target?.items.length, s.state.hands[1]?.length];
    };
    expect(aid([])).toEqual([2, 6, 0, 2]);
    expect(aid([], 'u')).toEqual([1, 2, 1, 1]);
    expect(aid(['helper'])).toEqual([4, 6, 0, 4]);
    expect(aid(['questing'])).toEqual([1, 5, 1, 1]);
  });
  test('7.5.4: battles the player with the most points, again for two items each, a point for each warrior', () => {
    const s = vagabot('daylight', {
      others: ['eyrie', 'alliance'],
      items: 'uuuuu',
      order: RABBIT,
      at: 'c1',
      pieces: [{}, { warrior: { c1: 1, c5: 3 } }, { warrior: { c1: 1 } }],
      also: (x) => {
        setScore(x, 1, 3);
        loadDice(x, 3, 0);
      },
    });
    expect(s.decision().options[0]).toMatchObject({ id: 'battle:c1', target: 1 });
    s.answer('battle:c1');
    // One hit at most (7.2.4), and nothing of theirs is left there.
    expect(s.state.seats[0]?.score).toBe(1);
    expect(signs(s)).toBe('xuuuu');
    expect(s.asked).not.toEqual(['0 clockwork.act']);
  });
  test('Berserker: to the clearing with the most pieces', () => {
    const s = vagabot('daylight', {
      items: 'uuu',
      order: RABBIT,
      at: 'c1',
      pieces: [{}, { warrior: { c1: 1, c5: 3 } }],
      choice: { traits: ['berserker'] },
    });
    expect(s.options()).toEqual(['move:c5']);
  });
  test('Marksman: a hit before the roll', () => {
    const s = vagabot('daylight', {
      items: 'u',
      order: RABBIT,
      at: 'c1',
      pieces: [{}, { warrior: { c1: 2 } }],
      choice: { traits: ['marksman'] },
      also: (x) => loadDice(x, 0, 0),
    });
    acts(s);
    expect(s.state.board.c1?.warriors[1]).toBe(1);
    expect(s.state.seats[0]?.score).toBe(1);
  });
  test('7.5.5, 7.6: repairs what is face up first, and refreshes four, or six without damage', () => {
    const repair = vagabot('daylight', { items: 'uDd', order: RABBIT, at: 'c1' });
    expect(acts(repair)).toEqual(['repair']);
    expect(signs(repair)).toBe('xDu');
    const evening = (items: string, choice: Situation['choice'] = {}, at = 'c1') =>
      signs(vagabot('evening', { items, order: FOX, choice, at }));
    expect(evening('xxxxxxxx')).toBe('uuuuuuxx');
    expect(evening('xxxxxDd')).toBe('uuuuxDu');
    expect(evening('xxxxxDd', { level: 'easy' })).toBe('uuuxxDu');
    expect(evening('xxxxxDd', { level: 'challenging' })).toBe('uuuuuDu');
    expect(evening('xxDd', { traits: ['berserker'] })).toBe('uuxu');
    expect(evening('uDDd', {}, 'A')).toBe('uxxu');
  });

  /** The Eyrie attack him in Fox 1 with three warriors. */
  const attacked = (items: string, dice: [number, number], traits: string[] = []) => {
    const s = new Scene(
      ['eyrie', BOT],
      (x) => {
        x.setup.clockwork = { [BOT]: { level: 'default', traits } };
        pose(1, { items })(x);
        const at = x.board.c1;
        if (at) at.warriors[0] = 3;
        loadDice(x, ...dice);
      },
      (c) => startBattle(c, 0, 1, 'c1'),
      autumnWorld,
    );
    const left = s.state.seats[1]?.items.filter((x) => !x.damaged).map((x) => (x.exhausted ? 'x' : 'u'));
    return [left?.join(''), 3 - (s.state.board.c1?.warriors[0] ?? 0)];
  };
  test('7.2.4, 7.2.5: exhausted items take hits first, and the Battle Track adds to his own', () => {
    expect(attacked('uuuxx', [2, 1])).toEqual(['uuu', 1]);
    expect(attacked('uuuuu', [3, 3])).toEqual(['uu', 1]);
    expect(attacked('uuuuuu', [3, 3])).toEqual(['uuu', 2]);
    expect(attacked('uuuuuuuuu', [3, 3])).toEqual(['uuuuuu', 3]);
    // With Questing the damaged ones count for the track as well.
    expect(attacked('uuuddd', [3, 3])).toEqual(['', 1]);
    expect(attacked('uuuddd', [3, 3], ['questing'])).toEqual(['u', 2]);
  });
  test('7.2.4: the twelfth item adds a hit, and none on the track can be exhausted', () => {
    const s = vagabot('daylight', {
      items: 'u'.repeat(12),
      order: RABBIT,
      at: 'c1',
      pieces: [{}, { warrior: { c1: 9 } }],
      also: (x) => loadDice(x, 0, 0),
    });
    s.answer('battle:c1');
    expect(s.state.board.c1?.warriors[1]).toBe(8);
    // Nine that he can use: one for this battle, and two for each of four more.
    expect(acts(s).filter((x) => x.startsWith('battle'))).toHaveLength(4);
  });
  test('7.2.1.I: Full Removal damages three items', () => {
    const s = new Scene(
      ['alliance', BOT],
      (x) => pose(1, { items: 'uuuxx' })(x),
      (c) => removeAllEnemies(c, 0, ['c1']),
      autumnWorld,
    );
    expect(s.state.seats[1]?.items.filter((x) => !x.damaged)).toHaveLength(2);
    expect(s.state.pawns[1]).toEqual({ at: 'clearing', clearing: 'c1' });
  });

  describe('7.7: characters', () => {
    const special = (character: string, x: Partial<Parameters<typeof vagabot>[1]> = {}) => {
      // The ruins are out of the way, and there is nobody to battle but whom the test names.
      const s = vagabot('daylight', {
        items: 'uuu',
        order: FOX,
        at: 'c1',
        character,
        choice: { traits: ['questing'] },
        ...x,
        also: (y) => {
          for (const at of Object.values(y.board)) at.ruin = null;
          x.also?.(y);
        },
      });
      return s;
    };
    test('7.7.1: the Thief takes a card, which is discarded for a point', () => {
      const s = special('thief', {
        pieces: [{}, { warrior: { c1: 1 } }],
        also: (x) => deal(x, 1, FOX, MOUSE),
        order: 'tax-collector-fox-2',
      });
      s.answer('steal');
      expect(s.state.hands[1]).toHaveLength(1);
      expect(s.state.seats[0]?.score).toBe(1);
    });
    test('7.7.2: the Tinker crafts the topmost item among the discarded cards', () => {
      const s = special('tinker', { also: (x) => x.discard.push('root-tea-fox-1', MOUSE) });
      s.answer('dayLabor');
      expect(s.state.seats[0]).toMatchObject({ score: 1 });
      expect(s.state.seats[0]?.items.at(-1)?.item).toBe('tea');
      expect(s.state.discard).toEqual(['root-tea-fox-1', MOUSE]);
    });
    test('7.7.3: the Ranger hides with three damaged items', () => {
      expect(special('ranger', { items: 'uuddd' }).options()).toEqual(['slip:A', 'slip:B']);
      expect(special('ranger', { items: 'uudd' }).asked).not.toEqual(['0 clockwork.act']);
    });
    test('7.7.4: the Vagrant makes two others fight', () => {
      const s = special('vagrant', {
        others: ['eyrie', 'alliance'],
        pieces: [{}, { warrior: { c1: 2 } }, { warrior: { c1: 2 } }],
        also: (x) => loadDice(x, 1, 1),
      });
      s.answer('instigate');
      expect(s.find('battleStarted')).toMatchObject([{ attacker: 1, defender: 2 }]);
    });
    test('7.7.5: the Scoundrel burns three pieces and covers a slot', () => {
      const burn = { pieces: [{}, { warrior: { c10: 2 }, roost: { c10: 1 } }], at: 'c10', items: 'uud' };
      const s = special('scoundrel', burn);
      s.answer('scorch');
      expect(s.state.board.c10).toMatchObject({ warriors: {}, buildings: [] });
      // One for the roost.
      expect(s.state.seats[0]?.score).toBe(2);
      expect(signs(s)).toBe('xu');
      expect(s.state.seats[0]?.own).toMatchObject({ covered: { c10: { id: 'i2' } } });
      const few = special('scoundrel', { ...burn, pieces: [{}, { warrior: { c10: 3 } }] });
      expect(few.options()).toEqual(['battle:c10']);
    });
    test('7.7.6: bots enlist the Arbiter if it helps and they have more points, and people are asked', () => {
      const defends = (defender: FactionId, points: number, warriors: number) =>
        new Scene(
          ['marquise', defender, BOT],
          (x) => {
            pose(2, { items: 'uuuuuu' })(x);
            const at = x.board.c1;
            if (at) at.warriors = { 0: 3, 1: warriors };
            setScore(x, 1, points);
            loadDice(x, 0, 0);
          },
          (c) => startBattle(c, 0, 1, 'c1'),
          autumnWorld,
        );
      expect(defends('clockwork-eyrie', 3, 1).options()).toEqual(['enlist:2']);
      expect(defends('clockwork-eyrie', 0, 1).asked).toEqual(['0 idle']);
      expect(defends('clockwork-eyrie', 3, 3).asked).toEqual(['0 idle']);
    });
  });
});
