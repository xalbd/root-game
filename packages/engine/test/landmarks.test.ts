import { describe, expect, test } from 'vitest';
import { imagine } from '../src/bot/imagine.ts';
import { STANDARD } from '../src/game.ts';
import {
  type ClearingId,
  type FactionId,
  type GameState,
  LANDMARKS,
  type LandmarkId,
  MAPS,
  type Phase,
  setUp,
} from '../src/index.ts';
import { doesRule, inSupply, removePieces, startBattle, suitsOf, warriorsAt } from '../src/kit.ts';
import { sitesFor } from '../src/rules/landmarks.ts';
import { openSlots } from '../src/rules/queries.ts';
import { autumnWorld, deal, loadDice, put, Scene, type World } from './scene.ts';
import { autumnGame } from './stubs/index.ts';

/** Law 24, and the cards of the landmarks, which say the rest. On the Autumn map unless a test says otherwise. */

type Arrange = (s: GameState) => void;
const on = (map: string): World => ({
  ...autumnWorld,
  game: (chosen) => autumnGame(chosen, 1, { ...STANDARD, map }),
});
const place = (s: GameState, id: LandmarkId, at: ClearingId) => {
  const before = s.terrain ?? { suits: {} };
  s.terrain =
    id === 'ferry' || id === 'tower'
      ? { ...before, [id]: at }
      : { ...before, landmarks: [...(before.landmarks ?? []), { id, at }] };
};
/** The turn of seat 0, from the start of a phase. */
const turn = (arrange: Arrange, factions: FactionId[] = ['marquise', 'eyrie'], phase: Phase = 'daylight') =>
  new Scene(
    factions,
    (s) => {
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase, since: 0 } }];
    },
    undefined,
    autumnWorld,
  );
const fight = (arrange: Arrange, at: ClearingId, factions: FactionId[] = ['marquise', 'eyrie']) =>
  new Scene(factions, arrange, (c) => startBattle(c, 0, 1, at), autumnWorld);
const drawn = (s: Scene) =>
  s.find('cardMoved').filter((e) => e.from.zone === 'deck' && e.to.zone === 'hand').length;

describe('law 19.5: setting up landmarks', () => {
  const game = (
    count: 1 | 2,
    from: LandmarkId[],
    map = 'autumn',
    seats: FactionId[] = ['marquise', 'eyrie', 'alliance'],
  ) =>
    new Scene(
      seats,
      (s) => {
        s.stack.push({ id: 1, kind: 'landmarks', step: 'deal', data: { count, from } });
      },
      undefined,
      on(map),
    );
  test('law 19.5.3: the question is about the map in play only', () => {
    const asks = (map: string, id: LandmarkId) => game(1, [id], map).state.pending[0]?.prompt;
    expect(asks('winter', 'ferry')).toBe(
      'Place the Ferry in a clearing on the river. It cannot have a landmark or be adjacent to one.',
    );
    expect(asks('lake', 'lostcity')).toBe(
      'Place the Lost City in a coastal clearing. It cannot have a landmark or be adjacent to one.',
    );
    expect(asks('autumn', 'treetop')).toMatch(/^Place the Elder Treetop in a corner clearing/);
  });
  test('law 19.5.3: the last player places one, and the player before them the other', () => {
    const s = game(2, ['foxburrow', 'mousehold']);
    const [first, second] = s.find('landmarksDealt')[0]?.dealt ?? [];
    expect(s.asked).toEqual(['2 landmark.place']);
    s.answer(s.options()[0] as string);
    expect(s.find('landmarkPlaced').at(-1)?.landmark).toBe(first);
    expect(s.asked).toEqual(['1 landmark.place']);
    s.answer(s.options()[0] as string);
    expect(s.find('landmarkPlaced').at(-1)?.landmark).toBe(second);
    expect(s.asked).toEqual(['0 idle']);
  });
  test('comes before the factions in a new game, and only out of the chosen ones', () => {
    const start = setUp(['marquise', 'eyrie'], [1, 2, 3, 4], {
      ...STANDARD,
      landmarks: { count: 1, from: ['treetop'] },
    });
    expect(start.stack.at(-1)).toMatchObject({ kind: 'landmarks', data: { count: 1, from: ['treetop'] } });
  });
  test('each has its own kind of clearing', () => {
    const sites = (id: LandmarkId, map = 'autumn') => {
      const s = new Scene(['marquise', 'eyrie'], () => {}, undefined, on(map));
      return sitesFor(s.g, id).toSorted((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    };
    expect(sites('blackmarket')).toEqual(['c1', 'c9', 'c12']);
    expect(sites('tower')).toEqual(['c4', 'c6', 'c7', 'c8']);
    expect(sites('treetop')).toEqual(['c1', 'c3', 'c9', 'c12']);
    expect(sites('lostcity')).toEqual(['c2', 'c4', 'c7', 'c9', 'c11']);
    expect(sites('ferry')).toEqual(sites('lostcity'));
    expect(sites('foxburrow')).toEqual(['c1', 'c6', 'c8', 'c10']);
    expect(sites('mousehold')).toEqual(['c3', 'c5', 'c7', 'c11']);
    expect(sites('rabbittown')).toEqual(['c2', 'c4', 'c9', 'c12']);
    expect(sites('legendaryforge')).toHaveLength(12);
  });
  test('none can share a clearing, and only the Tower can be next to another', () => {
    const s = new Scene(['marquise', 'eyrie'], (x) => place(x, 'foxburrow', 'c6'), undefined, autumnWorld);
    expect(sitesFor(s.g, 'tower').toSorted()).toEqual(['c4', 'c7', 'c8']);
    expect(sitesFor(s.g, 'mousehold')).toEqual(['c3']);
  });
  test('law 19.5: the Ferry of the Lake goes wherever its player puts it, if it is dealt', () => {
    const s = game(1, ['ferry'], 'lake');
    expect(s.view(0).terrain?.ferry).toBeNull();
    s.answer('landmark:ferry:c5');
    expect(s.state.terrain?.ferry).toBe('c5');
  });
  test('law 19.5: otherwise the Ferry and the Tower stay where the map has them, and others keep away', () => {
    const lake = new Scene(['marquise', 'eyrie'], () => {}, undefined, on('lake'));
    expect(sitesFor(lake.g, 'legendaryforge')).not.toContain('c12');
    expect(sitesFor(lake.g, 'legendaryforge')).not.toContain('c8');
  });
  test('every landmark has a place on every map', () => {
    for (const { id: map } of MAPS)
      for (const { id } of LANDMARKS) {
        const s = new Scene(['marquise', 'eyrie'], () => {}, undefined, on(map));
        expect(sitesFor(s.g, id), `${id} on ${map}`).not.toEqual([]);
      }
  });
});

describe('the Tower and the Ferry on other maps', () => {
  test('the Tower scores a point for whoever rules it at the end of their Evening', () => {
    const s = turn(
      (x) => {
        place(x, 'tower', 'c7');
        put(x, 0, 'warrior', 'c7');
      },
      undefined,
      'evening',
    );
    while (s.state.turn.number === 1) s.answer(s.options()[0] as string);
    expect(s.find('scored')).toMatchObject([{ seat: 0, points: 1, reason: 'the Tower' }]);
  });
  test('the Ferry goes along a river, to the next clearing only, and draws a card', () => {
    const s = turn((x) => {
      place(x, 'ferry', 'c4');
      put(x, 0, 'warrior', 'c4', 2);
    });
    expect(s.options().filter((o) => o.endsWith(':ferry'))).toEqual(['move:c4:c2:ferry', 'move:c4:c7:ferry']);
    s.answer('move:c4:c7:ferry', 1);
    expect(s.state.terrain?.ferry).toBe('c7');
    expect(drawn(s)).toBe(1);
  });
});

describe('the Lost City', () => {
  test('is of every suit, and keeps its name', () => {
    const s = turn((x) => place(x, 'lostcity', 'c4'));
    expect(suitsOf(s.g, 'c4').toSorted()).toEqual(['fox', 'mouse', 'rabbit']);
    expect(s.view(0).clearings.find((c) => c.id === 'c4')).toMatchObject({ suit: 'rabbit' });
  });
  test('law 10.3.2: the Cult chooses which garden it starts with there', () => {
    const s = new Scene(
      ['cult', 'eyrie'],
      (x) => {
        place(x, 'lostcity', 'c9');
        x.stack.push({ id: 1, kind: 'cult.setup', step: 'start', data: { seat: 0 } });
      },
      undefined,
      autumnWorld,
    );
    s.answer('start:c9');
    expect(s.options()).toEqual(['garden-fox', 'garden-rabbit', 'garden-mouse']);
    s.answer('garden-mouse');
    expect(s.state.board.c9?.buildings).toEqual([{ seat: 0, name: 'garden-mouse' }]);
    expect(s.asked).toEqual(['0 cult.outcast']);
  });
  test('a workshop there crafts anything', () => {
    const s = turn((x) => {
      place(x, 'lostcity', 'c4');
      put(x, 0, 'workshop', 'c4');
      deal(x, 0, 'crossbow-bird-1', 'root-tea-fox-1', 'travel-gear-fox-1');
    });
    expect(s.options().filter((o) => o.startsWith('craft:'))).toHaveLength(3);
  });
  test('law 10.5.1: the Cult plants a garden of any suit there, by the card of any', () => {
    const s = turn(
      (x) => {
        place(x, 'lostcity', 'c4');
        put(x, 0, 'warrior', 'c4');
        deal(x, 0, 'ambush-fox-1');
      },
      ['cult', 'marquise'],
    );
    const builds = s.options().filter((o) => o.startsWith('build:c4:'));
    expect(builds.map((o) => o.split(':').at(-1)).toSorted()).toEqual(['fox', 'mouse', 'rabbit']);
    s.answer('build:c4:ambush-fox-1:mouse');
    expect(s.state.board.c4?.buildings).toEqual([{ seat: 0, name: 'garden-mouse' }]);
  });
  test('law 13.3.2: a warrior of the Corvids there stands for any suit that is still missing', () => {
    const s = new Scene(
      ['corvid', 'marquise'],
      (x) => {
        place(x, 'lostcity', 'c4');
        x.stack = [{ id: 0, kind: 'corvid.setup', step: 'start', data: { seat: 0 } }];
      },
      undefined,
      autumnWorld,
    );
    s.answer('scatter:c1').answer('scatter:c2'); // Fox and rabbit.
    expect(s.options()).toContain('scatter:c4');
    expect(s.options()).not.toContain('scatter:c9');
  });
  test('law 16.2.1.1: an enclave covers what is printed, not what a landmark adds', () => {
    const s = turn(
      (x) => {
        place(x, 'foxburrow', 'c6');
        x.board.c6?.tokens.push({ seat: 0, name: 'militant' });
      },
      ['diaspora', 'marquise'],
    );
    expect(suitsOf(s.g, 'c6')).toEqual(['frog', 'fox']);
  });
});

describe('the Elder Treetop', () => {
  test('adds a slot, which is used last', () => {
    const s = fight((x) => {
      place(x, 'treetop', 'c1');
      put(x, 1, 'roost', 'c1');
      put(x, 0, 'warrior', 'c1', 4);
      loadDice(x, 1, 0);
    }, 'c1');
    expect(s.state.treetop ?? null).toBeNull();
    expect(openSlots(s.g, 'c1')).toBeGreaterThan(0);
  });
  const both = (by: number, cause: 'effect' | 'cost' = 'effect') => {
    let slotted: unknown;
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => place(x, 'treetop', 'c1'),
      (c) => {
        for (const name of ['sawmill', 'sawmill'])
          c.emit({ type: 'piecesPlaced', seat: 0, kind: 'building', name, at: 'c1', count: 1 });
        slotted = c.s.treetop;
        removePieces(c, cause, [{ seat: 0, kind: 'building', name: 'sawmill', at: 'c1', count: 1, by }]);
      },
      autumnWorld,
    );
    expect(slotted).toEqual({ seat: 0, name: 'sawmill' });
    return s;
  };
  test('whoever removes an enemy building from it scores two', () => {
    const s = both(1);
    expect(s.state.seats[1]?.score).toBe(2);
    expect(s.state.treetop).toBeNull();
  });
  test('giving up a building of your own scores nothing and leaves the other in it', () => {
    const s = both(0, 'cost');
    expect(s.state.seats.map((x) => x.score)).toEqual([0, 0]);
    expect(s.view(1).treetop).toEqual({ seat: 0, name: 'sawmill' });
  });
});

describe('the Black Market', () => {
  const start = (factions?: FactionId[]) =>
    turn((x) => {
      place(x, 'blackmarket', 'c12');
      x.market = ['ambush-fox-1', 'ambush-mouse-1', 'ambush-rabbit-1'].map((card) => {
        x.deck.splice(x.deck.indexOf(card), 1);
        return { card, by: null };
      });
      put(x, 0, 'warrior', 'c12');
      deal(x, 0, 'ambush-bird-1');
    }, factions);
  test('three cards that nobody has seen lie next to it', () => {
    const s = new Scene(
      ['marquise', 'eyrie'],
      (x) => {
        x.stack.push({ id: 1, kind: 'landmarks', step: 'deal', data: { count: 1, from: ['blackmarket'] } });
      },
      undefined,
      autumnWorld,
    );
    const top = s.state.deck.slice(-3);
    s.answer('landmark:blackmarket:c1');
    expect(s.state.market?.map((x) => x.card)).toEqual(top);
    for (const viewer of [null, 0, 1]) {
      expect(s.view(viewer).market).toEqual(Array(3).fill({ by: null, card: null }));
      for (const card of top) expect(s.sentTo(viewer)).not.toContain(card);
    }
  });
  test('swaps a card from the hand for one of them, once a turn', () => {
    const s = start().answer('use:blackmarket:1:ambush-bird-1');
    expect(s.state.hands[0]).toEqual(['ambush-mouse-1']);
    expect(s.state.market?.[1]).toEqual({ card: 'ambush-bird-1', by: 0 });
    expect(s.options().filter((o) => o.startsWith('use:blackmarket'))).toEqual([]);
  });
  test('only the player who swapped knows either card', () => {
    const s = start().answer('use:blackmarket:1:ambush-bird-1');
    expect(s.view(0).market?.[1]).toEqual({ by: 0, card: 'ambush-bird-1' });
    for (const viewer of [null, 1]) {
      expect(s.view(viewer).market?.[1]).toEqual({ by: 0, card: null });
      expect(s.sentTo(viewer)).not.toContain('ambush-bird-1');
      expect(s.sentTo(viewer)).not.toContain('ambush-mouse-1');
    }
    // A bot only knows its own.
    const guesses = (seat: number) =>
      new Set(
        [1, 2, 3, 4, 5].map((n) => imagine(s.state, seat, autumnWorld.rules, [n, 2, 3, 4]).market?.[1]?.card),
      );
    expect([...guesses(0)]).toEqual(['ambush-bird-1']);
    expect(guesses(1).size).toBeGreaterThan(1);
  });
  test('needs a piece there', () => {
    const s = turn((x) => {
      place(x, 'blackmarket', 'c12');
      x.market = [{ card: x.deck.pop() as string, by: null }];
      deal(x, 0, 'ambush-bird-1');
    });
    expect(s.options().filter((o) => o.startsWith('use:blackmarket'))).toEqual([]);
  });
});

describe('the Legendary Forge', () => {
  const start = (at: ClearingId, factions?: FactionId[], more: Arrange = () => {}) =>
    turn((x) => {
      place(x, 'legendaryforge', 'c8'); // Fox.
      put(x, 0, 'warrior', at);
      if (x.seats[0]?.faction === 'marquise') put(x, 0, 'workshop', 'c6');
      deal(x, 0, 'crossbow-bird-1');
      more(x);
    }, factions);
  test('holds the items of its suit', () => {
    expect(start('c8').view(1).forge?.toSorted()).toEqual(['crossbow', 'hammer', 'sword']);
  });
  test('its items need a piece there', () => {
    const s = start('c7');
    expect(s.options().filter((o) => o.startsWith('craft'))).toEqual([]);
    expect(s.decision().unavailable.find((u) => u.action === 'craft')?.reason).toMatch(/Legendary Forge/);
  });
  test('its items also draw a card and score a point', () => {
    const s = start('c8').answer(
      start('c8')
        .options()
        .find((o) => o.startsWith('craft:')) as string,
    );
    expect(s.state.seats[0]?.score).toBe(2);
    expect(drawn(s)).toBe(1);
  });
  test('other items are as always', () => {
    const s = start('c7', undefined, (x) => {
      put(x, 0, 'workshop', 'c7');
      deal(x, 0, 'root-tea-fox-1');
    });
    s.answer(s.options().find((o) => o.startsWith('craft:root-tea')) as string);
    expect(s.state.seats[0]?.score).toBe(2);
    expect(drawn(s)).toBe(0);
  });
});

describe('Mousehold', () => {
  const lose = (at: ClearingId, factions?: FactionId[], more: Arrange = () => {}) =>
    fight(
      (x) => {
        place(x, 'mousehold', 'c3');
        put(x, 0, 'warrior', at, 3);
        put(x, 1, 'warrior', at, 3);
        loadDice(x, 2, 1);
        more(x);
      },
      at,
      factions,
    );
  test('takes in warriors that fall in another mouse clearing', () => {
    const s = lose('c7');
    s.answer('side:attacker').answer('place').answer('decline');
    expect(warriorsAt(s.g, 'c3', 0)).toBe(1);
    expect(warriorsAt(s.g, 'c7', 0)).toBe(2);
    expect(warriorsAt(s.g, 'c3', 1)).toBe(0);
  });
  test('not those that fall in it or in another suit', () => {
    expect(lose('c3').asked).toEqual(['0 idle']);
    expect(lose('c6').asked).toEqual(['0 idle']);
  });
  test('law 6.2.3: the same warriors come back once, to the keep or to Mousehold', () => {
    const s = lose('c7', ['marquise', 'eyrie'], (x) => {
      put(x, 0, 'keep', 'c1');
      deal(x, 0, 'ambush-mouse-1');
    });
    const before = inSupply(s.g, 0, 'warrior');
    while (s.state.pending.length > 0 && !s.asked[0]?.endsWith('idle')) {
      const d = s.decision();
      const mousehold = d.options.find((o) => o.label.startsWith('Mousehold'));
      if (d.seat === 0 && mousehold) s.answer(mousehold.id);
      else if (d.kind === 'landmark.mousehold') s.answer(d.seat === 0 ? 'place' : 'decline');
      else if (d.kind === 'marquise.hospitals') throw new Error('asked about the same warriors again');
      else s.answer(d.options[0]?.id as string);
    }
    expect(warriorsAt(s.g, 'c3', 0)).toBe(1);
    expect(inSupply(s.g, 0, 'warrior')).toBe(before - 1);
  });
  test('law 10.2.3: not those of a defending Cult, which become acolytes', () => {
    const s = lose('c7', ['marquise', 'cult']);
    expect(s.asked).toEqual(['0 landmark.mousehold']);
    expect(s.answer('decline').asked).toEqual(['0 idle']);
  });
});

describe('Foxburrow', () => {
  const start = (at: ClearingId) =>
    turn((x) => {
      place(x, 'foxburrow', 'c10');
      put(x, 0, 'warrior', at, 2);
    });
  const to = (s: Scene) =>
    s
      .options()
      .filter((o) => o.startsWith('move:'))
      .map((o) => o.split(':')[2])
      .toSorted();
  test('moves go between it and any fox clearing, both ways', () => {
    expect(to(start('c10'))).toEqual(['c1', 'c11', 'c6', 'c8', 'c9']);
    expect(to(start('c1'))).toEqual(['c10', 'c2', 'c4', 'c5']);
    expect(to(start('c2'))).toEqual(['c1', 'c3']);
  });
  test('law 4.2.1: still by rule', () => {
    const s = start('c10').answer('move:c10:c8', 1);
    expect(doesRule(s.g, 0, 'c8')).toBe(true);
  });
  test('only for moves: sympathy spreads along paths (law 8.4.2)', () => {
    const s = turn(
      (x) => {
        place(x, 'foxburrow', 'c10');
        put(x, 0, 'sympathy', 'c10');
        x.seats[0]?.piles.supporters?.push(...x.deck.splice(0, 8));
      },
      ['alliance', 'marquise'],
      'birdsong',
    );
    expect(s.options().some((o) => o.includes('c8'))).toBe(false);
  });
});

describe('Rabbittown', () => {
  const start = (factions?: FactionId[], more: Arrange = () => {}) =>
    turn((x) => {
      place(x, 'rabbittown', 'c4');
      put(x, 0, 'warrior', 'c2');
      put(x, 0, 'warrior', 'c9');
      put(x, 0, 'warrior', 'c1');
      put(x, 1, 'warrior', 'c4');
      deal(x, 0, 'ambush-rabbit-1', 'ambush-fox-1');
      more(x);
    }, factions);
  test('places a warrior for each other rabbit clearing with your pieces, then you must battle there', () => {
    const s = start();
    expect(s.options().filter((o) => o.startsWith('use:rabbittown'))).toEqual([
      'use:rabbittown:ambush-rabbit-1',
    ]);
    expect(s.decision().options.find((o) => o.id === 'use:rabbittown:ambush-rabbit-1')?.label).toMatch(
      /^Rabbittown: spend Ambush.* to place 2 warriors and battle$/,
    );
    s.answer('use:rabbittown:ambush-rabbit-1');
    expect(warriorsAt(s.g, 'c4', 0)).toBe(2);
    expect(s.asked).toEqual(['0 landmark.rabbittown']);
    expect(s.options()).toEqual(['battle:c4:1']);
    s.answer('battle:c4:1');
    expect(s.find('battleStarted')).toMatchObject([{ attacker: 0, defender: 1, at: 'c4' }]);
  });
  test('law 1.5.4: without anyone to battle, only the warriors come', () => {
    const s = start(undefined, (x) => {
      if (x.board.c4) x.board.c4.warriors = {};
      if (x.seats[1]) x.seats[1].supply.warrior = 20;
    });
    s.answer('use:rabbittown:ambush-rabbit-1');
    expect(s.asked).not.toEqual(['0 landmark.rabbittown']);
    expect(s.options().some((o) => o.startsWith('use:rabbittown'))).toBe(false);
  });
});
