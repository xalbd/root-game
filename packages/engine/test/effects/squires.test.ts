import { describe, expect, test } from 'vitest';
import { deedOptions, takeDeposit } from '../../src/factions/duchy/ministers.ts';
import { swayOptions } from '../../src/factions/duchy/sway.ts';
import { type Ctx, type GameState, validParam } from '../../src/index.ts';
import { matchesClearing, movePieces, rulerOf, spend, startBattle, warriorsAt } from '../../src/kit.ts';
import { obstacle } from '../../src/rules/craft.ts';
import { score } from '../../src/rules/score.ts';
import { craftFor, deal, loadDice, put, Scene, squiresWorld } from '../scene.ts';
import type { StubFaction } from '../stubs/index.ts';
import * as table from './table.ts';
import { at, craft, removed, scores, stackDeck } from './table.ts';

type Arrange = (s: GameState) => void;
const scene = (factions: StubFaction[], arrange: Arrange, run?: (c: Ctx) => void) =>
  table.scene(factions, arrange, run, squiresWorld);
const playing = (factions: StubFaction[], arrange: Arrange) => table.playing(factions, arrange, squiresWorld);
const use = (card: string, option = 'use') => `use:${card}:${option}`;
const usable = (s: Scene, card: string) =>
  s
    .options()
    .filter((o) => o.startsWith(`use:${card}:`))
    .map((o) => o.slice(`use:${card}:`.length));
const play = (s: Scene, seat = 0) => s.state.seats[seat]?.play;
const hand = (s: Scene, seat = 0) => s.state.hands[seat];
const optionFor = (s: Scene, card: string) => {
  const o = s.decision().options.find((x) => x.subject?.type === 'card' && x.subject.card === card);
  if (!o) throw new Error(`nothing is about ${card}`);
  return o.id;
};

describe('at the start of Birdsong', () => {
  test('Sky Couriers: one card more than you spend, once', () => {
    const CARD = 'sky-couriers-bird-1';
    const s = playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, CARD);
      deal(x, 0, 'anvil-fox-1', 'root-tea-mouse-1', 'crossbow-mouse-1');
      stackDeck(x, 'ambush-fox-1', 'ambush-mouse-1', 'ambush-rabbit-1', 'ambush-bird-1');
    });
    expect(s.options()).toContain('continue');
    s.answer(use(CARD), ['anvil-fox-1', 'root-tea-mouse-1']);
    expect(hand(s)).toEqual(['crossbow-mouse-1', 'ambush-fox-1', 'ambush-mouse-1', 'ambush-rabbit-1']);
    expect([play(s), s.state.discard]).toEqual([[], ['anvil-fox-1', 'root-tea-mouse-1', CARD]]);
  });
  test('Riversteads: draws by itself, one card for each river clearing', () => {
    const s = playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, 'riversteads-rabbit-1');
      for (const c of ['c4', 'c7', 'c6']) put(x, 0, 'warrior', c);
      stackDeck(x, 'ambush-fox-1', 'ambush-mouse-1', 'ambush-rabbit-1');
    });
    expect([s.asked, hand(s), play(s)]).toEqual([
      ['0 mice.birdsong'],
      ['ambush-fox-1', 'ambush-mouse-1'],
      [],
    ]);
  });
  test('law 1.1.3: with several, their owner chooses the order, and what must be done can’t be skipped', () => {
    const s = playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, 'riversteads-rabbit-1', 'sky-couriers-bird-1');
      put(x, 0, 'warrior', 'c4');
      deal(x, 0, 'anvil-fox-1');
      stackDeck(x, 'ambush-fox-1', 'ambush-mouse-1', 'ambush-rabbit-1');
    });
    expect(s.options()).toEqual([use('riversteads-rabbit-1'), use('sky-couriers-bird-1')]);
    s.answer(use('riversteads-rabbit-1'));
    expect(s.options()).toEqual([use('sky-couriers-bird-1'), 'continue']);
  });
  test('Hidden Warrens: to any clearing of the same suit, whoever rules', () => {
    const CARD = 'hidden-warrens-rabbit-1';
    const s = playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, CARD);
      put(x, 0, 'warrior', 'c1', 2);
      put(x, 1, 'warrior', 'c1', 5);
      put(x, 1, 'warrior', 'c10', 5);
    });
    s.answer(use(CARD));
    expect(hand(s)).toEqual([CARD]);
    expect(s.options()).toEqual(['c6', 'c8', 'c10'].map((c) => `move:c1:${c}`));
    s.answer('move:c1:c10', 2);
    expect([warriorsAt(s.g, 'c10', 0), s.asked]).toEqual([2, ['0 mice.birdsong']]);
  });
  test('Apprentice: a card for free, then it is gone', () => {
    const s = playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, 'apprentice-fox-1');
      deal(x, 0, 'anvil-fox-1', 'ambush-fox-1');
    });
    expect(s.options()).toEqual(['craft:anvil-fox-1']);
    s.answer('craft:anvil-fox-1');
    expect([scores(s), play(s)]).toEqual([[2, 0], []]);
    expect(s.state.discard).toEqual(['anvil-fox-1', 'apprentice-fox-1']);
  });
  test('Apprentice: shows the hand if nothing in it can be crafted', () => {
    const s = playing(['mice', 'cats', 'birds'], (x) => {
      craftFor(x, 0, 'apprentice-fox-1');
      deal(x, 0, 'ambush-fox-1');
    });
    expect(s.find('handShown').map((e) => [e.to, e.cards])).toEqual([
      [1, ['ambush-fox-1']],
      [2, ['ambush-fox-1']],
    ]);
    expect(play(s)).toEqual(['apprentice-fox-1']);
  });
  test('Shadow Council: others fight for a card, then it returns', () => {
    const CARD = 'shadow-council-bird-1';
    const s = playing(['mice', 'cats', 'birds'], (x) => {
      craftFor(x, 0, CARD);
      deal(x, 0, 'anvil-fox-1');
      for (const c of ['c6', 'c5']) for (const seat of [1, 2]) put(x, seat, 'warrior', c, 2);
      loadDice(x, 1, 0);
    });
    s.answer('1');
    // c5 is a mouse clearing, and there is no card for it.
    expect(s.options()).toEqual(['battle:c6:2', 'back']);
    expect(s.decision().options[0]?.battle?.attacker).toBe(1);
    s.answer('back').answer('1').answer('battle:c6:2');
    s.answer(optionFor(s, 'anvil-fox-1'));
    expect([removed(s), hand(s), play(s)]).toEqual([[['1 2.warrior c6']], [CARD], []]);
  });
});

describe('Friend cards', () => {
  const duchy = (arrange: Arrange, run?: (c: Ctx) => void) =>
    new Scene(['duchy', 'cats'], arrange, run, squiresWorld);
  const arrange = (x: GameState) => {
    craftFor(x, 0, 'friend-of-the-foxes-fox-1');
    deal(x, 0, 'anvil-fox-1', 'ambush-fox-1', 'root-tea-rabbit-1', 'friend-of-the-mice-mouse-1');
  };
  test('one card of the suit counts as any other, once each turn', () => {
    const s = scene(['mice', 'cats'], arrange, (c) => {
      expect(matchesClearing(c, 'anvil-fox-1', 'c3')).toBe(true);
      expect(matchesClearing(c, 'root-tea-rabbit-1', 'c3')).toBe(false);
      spend(c, 0, 'anvil-fox-1', ['fox']);
      expect(matchesClearing(c, 'ambush-fox-1', 'c3')).toBe(true);
      spend(c, 0, 'ambush-fox-1', ['mouse']);
    });
    expect(play(s)).toEqual(['friend-of-the-foxes-fox-1']);
    expect(s.state.turn.used).toEqual(['friend-of-the-foxes-fox-1']);
  });
  test('law 12.5.3: the Duchy shows one of the suit as another, for a clearing of its own', () => {
    const show = (...friend: string[]) => {
      const s = duchy((x) => {
        craftFor(x, 0, ...friend);
        for (const c of ['c1', 'c3', 'c5']) put(x, 0, 'warrior', c);
        deal(x, 0, 'anvil-fox-1', 'ambush-fox-1', 'apprentice-fox-1');
      });
      return swayOptions(s.g, 0).options.find((o) => o.id === 'sway:foremole')?.param;
    };
    expect(show()).toBeUndefined();
    expect(show('friend-of-the-foxes-fox-1')).toMatchObject({ type: 'subset', size: 2 });
  });
  test('law 12.5.2.5: the Banker takes one of the suit among others', () => {
    const cards = ['anvil-fox-1', 'root-tea-mouse-1', 'ambush-mouse-1'];
    const s = duchy(
      (x) => {
        craftFor(x, 0, 'friend-of-the-foxes-fox-1');
        deal(x, 0, ...cards, 'ambush-fox-1');
      },
      (c) => {
        const [option] = deedOptions(c, 0, 'banker');
        if (!option) throw new Error('nothing to bank');
        expect(validParam(option.param, cards)).toBe(true);
        expect(validParam(option.param, ['anvil-fox-1', 'ambush-fox-1', 'root-tea-mouse-1'])).toBe(false);
        takeDeposit(c, 0, option, cards);
      },
    );
    expect([scores(s)[0], s.state.turn.used]).toEqual([3, ['friend-of-the-foxes-fox-1']]);
  });
  test('nobody can craft two of them', () => {
    const s = scene(['mice', 'cats'], arrange);
    expect(obstacle(s.g, 0, 'friend-of-the-mice-mouse-1')).toBe('You already have another Friend card.');
    expect(obstacle(s.g, 1, 'friend-of-the-mice-mouse-1')).toBeNull();
  });
});

test('Squires: this card or another of the suit, to move from or battle in one', () => {
  const CARD = 'fox-squires-fox-1';
  const s = playing(['mice', 'cats'], (x) => {
    craftFor(x, 0, CARD);
    deal(x, 0, 'anvil-fox-1', 'root-tea-mouse-1');
    for (const c of ['c6', 'c5']) {
      put(x, 0, 'warrior', c, 2);
      put(x, 1, 'warrior', c);
    }
  }).answer('done');
  expect(usable(s, CARD)).toEqual([CARD, 'anvil-fox-1']);
  s.answer(use(CARD, 'anvil-fox-1'));
  expect(s.state.discard).toEqual(['anvil-fox-1']);
  expect(s.options()).toContain('battle:c6:1');
  expect(s.options().filter((o) => !o.includes(':c6:'))).toEqual([]);
  s.answer('move:c6:c7', 1);
  expect([s.asked, usable(s, CARD), play(s)]).toEqual([['0 mice.daylight'], [], [CARD]]);
});

describe('after a move', () => {
  const move = (c: Ctx, actor = 0) =>
    movePieces(c, { actor, from: at('c6'), to: at('c7'), pieces: [{ seat: 0, kind: 'warrior', count: 2 }] });
  const start = (card: string, run = (c: Ctx) => move(c)) =>
    scene(
      ['mice', 'cats'],
      (x) => {
        craftFor(x, 0, card);
        loadDice(x, 1, 0);
        put(x, 0, 'warrior', 'c6', 3);
        put(x, 0, 'warrior', 'c1');
        put(x, 1, 'warrior', 'c7');
      },
      run,
    );
  test('Supply Train: once more, to or from where they arrived', () => {
    const s = start('supply-train-fox-1');
    expect(s.asked).toEqual(['0 supply-train']);
    expect(s.options()).toContain('move:c6:c7');
    expect(s.options()).toContain('move:c7:c8');
    expect(s.options().some((o) => o.startsWith('move:c1:'))).toBe(false);
    s.answer('move:c7:c8', 1);
    expect([hand(s), s.asked]).toEqual([['supply-train-fox-1'], ['0 idle']]);
    expect(play(start('supply-train-fox-1').answer('decline'))).toEqual(['supply-train-fox-1']);
  });
  test('Raiding Party: a battle where they arrived', () => {
    const s = start('raiding-party-mouse-1');
    expect(s.options()).toEqual(['battle:c7:1', 'decline']);
    s.answer('battle:c7:1');
    expect([hand(s), removed(s)]).toEqual([['raiding-party-mouse-1'], [['1 1.warrior c7']]]);
  });
  test('not if somebody else moves them', () => {
    expect(start('supply-train-fox-1', (c) => move(c, 1)).asked).toEqual(['0 idle']);
  });
});

describe('in battle', () => {
  const fight = (arrange: Arrange, attacker = 0) =>
    scene(
      ['mice', 'cats', 'birds'],
      (x) => {
        loadDice(x, 1, 0);
        put(x, 0, 'warrior', 'c6', 3);
        put(x, 1, 'warrior', 'c6', 3);
        arrange(x);
      },
      (c) => startBattle(c, attacker, 1 - attacker, 'c6'),
    );

  test('Bold Leadership: one more hit, then a card or itself', () => {
    const start = () =>
      fight((x) => {
        craftFor(x, 0, 'bold-leadership-fox-1');
        deal(x, 0, 'anvil-fox-1', 'root-tea-mouse-1');
      });
    const s = start();
    expect(removed(s)).toEqual([['2 1.warrior c6']]);
    expect(s.options()).toEqual(['spend:anvil-fox-1', 'decline']);
    expect(play(start().answer('spend:anvil-fox-1'))).toEqual(['bold-leadership-fox-1']);
    expect(hand(start().answer('decline'))).toContain('bold-leadership-fox-1');
  });
  test('Bold Leadership does nothing in defence', () => {
    const s = fight((x) => craftFor(x, 0, 'bold-leadership-fox-1'), 1);
    // The mice take the higher roll in defence (Law 8.2.2).
    expect([removed(s), s.asked]).toEqual([[['1 1.warrior c6']], ['0 idle']]);
  });
  test('Standard Bearer: battle again', () => {
    const s = fight((x) => craftFor(x, 0, 'standard-bearer-rabbit-1'));
    expect(s.options()).toEqual(['battle:c6:1', 'decline']);
    s.answer('battle:c6:1');
    expect([s.find('battleStarted').length, hand(s)]).toEqual([2, ['standard-bearer-rabbit-1']]);
  });
  test('Tactician: a move to the battle before the roll', () => {
    const CARD = 'tactician-fox-1';
    const s = fight((x) => {
      craftFor(x, 0, CARD);
      put(x, 0, 'warrior', 'c7', 2);
    });
    s.answer(use(CARD, 'move:c7:c6'), 2);
    expect([warriorsAt(s.g, 'c6', 0), hand(s), s.asked]).toEqual([5, [CARD], ['0 idle']]);
  });
  test('Lookouts: a warrior more for the defender, who can’t refuse', () => {
    const CARD = 'lookouts-rabbit-1';
    const s = fight((x) => craftFor(x, 1, CARD));
    expect(s.options()).toEqual([use(CARD)]);
    s.answer(use(CARD));
    expect([s.find('piecesPlaced').at(-1)?.at, hand(s, 1)]).toEqual(['c6', [CARD]]);
    expect(fight((x) => craftFor(x, 0, CARD)).asked).toEqual(['0 idle']);
  });
  test('The Faithful: an extra hit, and the top card says whether they stay', () => {
    const CARD = 'the-faithful-rabbit-1';
    const start = (top: string) =>
      fight((x) => {
        craftFor(x, 0, CARD);
        stackDeck(x, top, 'ambush-rabbit-1');
      }).answer(use(CARD));
    const kept = start('anvil-fox-1');
    expect([removed(kept), play(kept), kept.state.discard]).toEqual([
      [['2 1.warrior c6']],
      [CARD],
      ['anvil-fox-1'],
    ]);
    expect(start('root-tea-mouse-1').state.discard).toEqual(['root-tea-mouse-1', CARD]);
  });
  describe('Mice-in-a-Bush', () => {
    const CARD = 'mice-in-a-bush-mouse-1';
    test('one hit at once, for a card that matches or itself', () => {
      const start = () =>
        fight((x) => {
          craftFor(x, 1, CARD);
          deal(x, 1, 'anvil-fox-1', 'root-tea-mouse-1', 'ambush-fox-1');
          deal(x, 0, 'ambush-bird-1');
        });
      const s = start();
      expect(s.options()).toEqual(['ambush:ambush-fox-1', `spring:${CARD}`, 'spring:anvil-fox-1', 'decline']);
      s.answer('spring:anvil-fox-1');
      expect([s.asked, play(s, 1)]).toEqual([['0 battle.foil'], [CARD]]);
      s.answer('decline');
      expect(removed(s)[0]).toEqual(['1 0.warrior c6']);
      const own = start().answer(`spring:${CARD}`).answer('ambush:ambush-bird-1');
      expect([play(own, 1), removed(own)]).toEqual([[], [['1 1.warrior c6']]]);
    });
    test('also with an empty hand, but not to attack', () => {
      expect(fight((x) => craftFor(x, 1, CARD)).options()).toEqual([`spring:${CARD}`, 'decline']);
      expect(fight((x) => craftFor(x, 0, CARD)).asked).toEqual(['0 idle']);
    });
  });
});

describe('immediate effects', () => {
  test('Feather Rufflers: two warriors where you have pieces', () => {
    const s = scene(
      ['cats', 'mice'],
      (x) => {
        deal(x, 0, 'feather-rufflers-bird-1');
        put(x, 0, 'workshop', 'c3');
        put(x, 0, 'workshop', 'c6');
      },
      craft('feather-rufflers-bird-1'),
    );
    expect(s.options()).toEqual(['place:c3', 'place:c6']);
    s.answer('place:c6');
    expect([warriorsAt(s.g, 'c6', 0), s.state.discard]).toEqual([2, ['feather-rufflers-bird-1']]);
  });
  test('Spy Network: trades a card for a crafted one, and goes into the deck', () => {
    const CARD = 'spy-network-bird-1';
    const s = scene(
      ['cats', 'mice', 'birds'],
      (x) => {
        deal(x, 0, CARD, 'anvil-fox-1');
        craftFor(x, 1, 'tactician-fox-1');
        put(x, 0, 'workshop', 'c3');
        x.discard = ['root-tea-mouse-1'];
        x.deck = x.deck.filter((card) => card !== 'root-tea-mouse-1');
      },
      craft(CARD),
    );
    s.answer('take:tactician-fox-1').answer('give:anvil-fox-1');
    expect([hand(s), hand(s, 1), play(s, 1)]).toEqual([['tactician-fox-1'], ['anvil-fox-1'], []]);
    expect(s.state.deck).toContain(CARD);
    expect(s.state.discard).toEqual(['root-tea-mouse-1']);
    expect(s.sentTo(2)).not.toContain('anvil-fox-1');
  });
});

describe('Silver-Tongue', () => {
  const CARD = 'silver-tongue-bird-1';
  const start = () =>
    playing(['mice', 'cats'], (x) => {
      craftFor(x, 0, CARD);
      deal(x, 0, 'anvil-fox-1');
      put(x, 0, 'warrior', 'c6');
      put(x, 1, 'warrior', 'c6', 3);
      put(x, 0, 'warrior', 'c1');
    }).answer('done');
  test('a clearing counts as ruled for the next action, and no longer', () => {
    const s = start();
    expect(usable(s, CARD)).toEqual(['c6']);
    s.answer(use(CARD, 'c6'));
    expect(s.options()).toEqual(['spend:anvil-fox-1', `spend:${CARD}`]);
    s.answer(`spend:${CARD}`);
    expect([rulerOf(s.g, 'c6'), s.asked, s.state.discard]).toEqual([0, ['0 mice.daylight'], [CARD]]);
    s.answer(s.options()[0] ?? '');
    expect(rulerOf(s.g, 'c6')).toBe(1);
  });
  test('keeps itself for another card', () => {
    const s = start().answer(use(CARD, 'c6')).answer('spend:anvil-fox-1');
    expect([play(s), usable(s, CARD)]).toEqual([[CARD], []]);
  });
});

describe('Brazen Demagogue', () => {
  const CARD = 'brazen-demagogue-mouse-1';
  const start = (faction: StubFaction = 'cats') =>
    playing([faction, 'birds', 'mice'], (x) => {
      craftFor(x, 0, CARD);
      x.available = table.pulled(x, 'dominance-fox-1');
      const [mine] = x.seats;
      if (mine) mine.score = 5;
    });
  const evening = (s: Scene) => {
    for (let i = 0; i < 20 && s.asked[0] !== '0 brazen-demagogue'; i++) s.answer(s.options().at(-1) ?? '');
    return s;
  };
  test('takes one at the end of Evening, even below ten points, and goes on scoring', () => {
    const s = evening(start());
    expect(s.options()).toEqual(['take:dominance-fox-1', 'activate:dominance-fox-1']);
    s.answer('activate:dominance-fox-1');
    expect(s.state.seats[0]?.victory).toMatchObject({ type: 'dominance', keepsScore: true });
    expect([play(s), s.state.discard]).toEqual([['dominance-fox-1'], [CARD]]);
  });
  test('thirty points still win', () => {
    const s = scene(
      ['cats', 'birds'],
      (x) => {
        const [mine] = x.seats;
        if (!mine) return;
        mine.score = 29;
        mine.victory = { type: 'dominance', card: 'dominance-fox-1', suit: 'fox', keepsScore: true };
      },
      (c) => score(c, [{ seat: 0, points: 1, reason: 'test' }]),
    );
    expect(s.state.winners).toEqual([0]);
  });
  test('or takes it to the hand', () => {
    expect(hand(evening(start()).answer('take:dominance-fox-1'))).toContain('dominance-fox-1');
  });
});
