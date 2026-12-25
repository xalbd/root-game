import { describe, expect, test } from 'vitest';
import { type Ctx, getMap, markersOf, STANDARD, setUp } from '../../src/index.ts';
import { giveCard, startBattle, takeRandomCard } from '../../src/kit.ts';
import { autumnWorld, deal, loadDice, put, Scene } from '../scene.ts';
import { acts, phase, type Situation, setScore } from './table.ts';

const BOT = 'clockwork-marquise';
const marquise = (name: 'birdsong' | 'daylight' | 'evening', x: Omit<Situation, 'bot'>) =>
  phase(name, { bot: BOT, ...x });
const everywhereBut = (...gone: string[]) =>
  Object.fromEntries(
    getMap('autumn')
      .clearings.filter(({ id }) => !gone.includes(id))
      .map(({ id }) => [id, 1]),
  );

describe('rootbotics 2, 3: what all bots share', () => {
  test('3.1: every clearing of every map has a marker, and the corners come first', () => {
    for (const id of ['autumn', 'winter', 'lake', 'mountain', 'marsh', 'gorge']) {
      const { clearings, opposites } = getMap(id);
      const markers = markersOf(id);
      expect([...markers].sort()).toEqual(clearings.map((x) => x.id).sort());
      expect(markers.slice(0, 4).sort()).toEqual(opposites.flat().sort());
    }
  });
  test('3.2: it takes the place of the Marquise', () => {
    expect(() => setUp([BOT, 'marquise'], [1, 2, 3, 4])).toThrow('3.2');
  });
  test('3.4: no hand, and no dominance cards against two people', () => {
    const s = setUp([BOT, 'eyrie', 'alliance'], [1, 2, 3, 4]);
    expect(s.hands.map((x) => x.length)).toEqual([0, 3, 3]);
    expect([...s.deck, ...s.hands.flat()].some((x) => x.startsWith('dominance'))).toBe(false);
    const three = setUp([BOT, 'eyrie', 'alliance', 'vagabond'], [1, 2, 3, 4]);
    expect([...three.deck, ...three.hands.flat()].filter((x) => x.startsWith('dominance'))).toHaveLength(4);
  });
  test('neither hirelings nor the advanced setup', () => {
    const table = { ...STANDARD, hirelings: ['spies', 'patrol', 'vaults'] };
    expect(() => setUp([BOT, 'eyrie'], [1, 2, 3, 4], table)).toThrow('hirelings');
  });
  test('1.1: an item without crafting pieces, for one point', () => {
    const s = marquise('birdsong', { deck: ['root-tea-fox-1'] });
    expect(acts(s)).toEqual(['reveal', 'craft']);
    expect(s.state.seats[0]?.score).toBe(1);
    expect(s.state.seats[0]?.items.map((x) => x.item)).toEqual(['tea']);
  });
  test('1.1.3: nothing else on a card is ever crafted', () => {
    expect(acts(marquise('birdsong', { deck: ['tax-collector-fox-1'] }))).toEqual(['reveal']);
  });
  test('2.8.2: nobody is asked for an ambush against it', () => {
    const s = marquise('daylight', {
      pieces: [{ warrior: { c1: 2 } }, { warrior: { c1: 2 } }],
      order: 'tax-collector-fox-1',
      also: (x) => {
        loadDice(x, 1, 1);
        x.hands[1]?.push('ambush-fox-1');
        x.deck = x.deck.filter((card) => card !== 'ambush-fox-1');
      },
    });
    s.answer('battle:c1');
    expect(s.asked).toEqual(['0 clockwork.act']);
  });
});

test('the example in the Law: a first turn with Root Tea', () => {
  const start = {
    others: ['eyrie'],
    pieces: [
      {
        keep: { c1: 1 },
        warrior: { ...everywhereBut('c12'), c1: 2 },
        sawmill: { c1: 1 },
        workshop: { c4: 1 },
        recruiter: { c5: 1 },
      },
      { warrior: { c12: 6 }, roost: { c12: 1 } },
    ],
    order: 'root-tea-fox-1',
  };
  const s = marquise('daylight', start);
  expect(acts(s)).toEqual(['recruit', 'place:sawmill:c8']);
  expect(s.find('piecesPlaced').map((e) => `${e.name} ${e.at}`)).toEqual([
    'warrior c1',
    'warrior c8',
    'warrior c10',
    'warrior c6',
    'sawmill c8',
  ]);
  const evening = marquise('evening', {
    ...start,
    pieces: [{ sawmill: { c1: 1, c8: 1 }, workshop: { c4: 1 }, recruiter: { c5: 1 } }],
  });
  expect(evening.state.seats[0]?.score).toBe(1);
  expect(evening.state.discard).toContain('root-tea-fox-1');
});

describe('rootbotics 4: Mechanical Marquise 2.0', () => {
  const FOX = 'tax-collector-fox-1';
  const BIRD = 'armorers-bird-1';
  test('4.5.1: battles in every ordered clearing, against the most pieces, then the most points', () => {
    const s = marquise('daylight', {
      others: ['eyrie', 'alliance'],
      pieces: [
        { warrior: { c1: 3, c6: 3, c3: 3 } },
        { warrior: { c1: 1, c6: 2, c3: 1 } },
        { warrior: { c1: 1, c6: 1 } },
      ],
      order: FOX,
      also: (x) => {
        setScore(x, 2, 5);
      },
    });
    expect(s.options()).toEqual(['battle:c1']);
    expect(s.decision().options[0]?.target).toBe(2);
    s.answer('battle:c1');
    expect(s.options()).toEqual(['battle:c6']);
    expect(s.decision().options[0]?.target).toBe(1);
  });
  test('4.5.2: four warriors, spread evenly', () => {
    const s = marquise('daylight', {
      pieces: [{ warrior: { c1: 1, c6: 1, c8: 1, c3: 1 } }],
      order: FOX,
    });
    s.answer('recruit');
    expect(s.find('piecesPlaced').map((e) => [e.at, e.count])).toEqual([
      ['c1', 2],
      ['c8', 1],
      ['c6', 1],
    ]);
  });
  test('the easy one recruits two, the challenging one two more', () => {
    const at = { pieces: [{ warrior: { c1: 1, c6: 1 } }], order: FOX };
    const placed = (level: 'easy' | 'challenging') => {
      const s = marquise('daylight', { ...at, choice: { level } });
      acts(s);
      return s.find('piecesPlaced').flatMap((e) => (e.name === 'warrior' ? [[e.at, e.count]] : []));
    };
    expect(placed('easy').slice(0, 2)).toEqual([
      ['c1', 1],
      ['c6', 1],
    ]);
    expect(placed('challenging').slice(0, 3)).toEqual([
      ['c1', 2],
      ['c6', 2],
      ['c1', 2],
    ]);
  });
  test('4.5.4: all but three move to where the most enemies are', () => {
    const s = marquise('daylight', {
      pieces: [
        { warrior: { c1: 5 }, sawmill: { c1: 1 }, workshop: { c8: 1 } },
        { warrior: { c5: 2, c4: 1 } },
      ],
      order: FOX,
    });
    expect(acts(s)).toContain('move:c1');
    const [move] = s.find('piecesMoved');
    expect(move?.to).toEqual({ at: 'clearing', clearing: 'c5' });
    // Two were recruited there, and two at the workshop.
    expect(move?.pieces[0]?.count).toBe(4);
  });
  test('4.5.5: without a building it goes on with another order card', () => {
    const s = marquise('daylight', {
      pieces: [{ warrior: { c1: 1 }, sawmill: { c1: 1 } }],
      order: FOX,
      deck: ['command-warren-rabbit-1', BIRD],
      choice: { level: 'easy' },
    });
    expect(acts(s).filter((x) => x === 'expand')).toHaveLength(2);
    expect(s.state.discard).toEqual([FOX, 'command-warren-rabbit-1']);
  });
  test('4.7: with a bird it recruits in the two last clearings and battles where it has moved', () => {
    const s = marquise('daylight', {
      pieces: [{ warrior: { c1: 6, c2: 1, c6: 1 } }, { warrior: { c5: 1 } }],
      order: BIRD,
      also: (x) => loadDice(x, 0, 0),
    });
    // 4.7.3: all tracks are alike, so a sawmill, in the clearing with the most warriors.
    expect(acts(s)).toEqual(['recruit', 'place:sawmill:c1', 'move:c1', 'battle:c5']);
    const recruits = s.find('piecesPlaced').filter((e) => e.name === 'warrior');
    expect(recruits.map((e) => [e.at, e.count])).toEqual([
      ['c6', 2],
      ['c2', 2],
    ]);
  });
  test('4.6.1: a bird scores the best track', () => {
    const s = marquise('evening', {
      pieces: [{ sawmill: { c1: 1 }, workshop: { c4: 1, c3: 2, c10: 1 } }],
      order: BIRD,
      choice: { level: 'nightmare' },
    });
    expect(s.find('scored').map((e) => e.points)).toEqual([3, 1]);
  });
  /** The Eyrie attack in Mouse 3 with two hits, or three against a defenseless clearing. */
  const attacked = (pieces: Situation['pieces'], traits: string[], dice = 1) =>
    new Scene(
      ['eyrie', BOT],
      (s) => {
        s.setup.clockwork = { [BOT]: { level: 'default', traits } };
        for (const [seat, own] of (pieces ?? []).entries())
          for (const [name, places] of Object.entries(own))
            for (const [at, count] of Object.entries(places ?? {})) put(s, seat, name, at, count);
        loadDice(s, dice, dice);
      },
      (c) => startBattle(c, 0, 1, 'c3'),
      autumnWorld,
    );
  test('1.2.1: tokens go before buildings, and nobody is asked', () => {
    const s = attacked([{ warrior: { c3: 3 } }, { keep: { c3: 1 }, sawmill: { c3: 1 } }], [], 0);
    expect(s.asked).toEqual(['0 idle']);
    expect(s.state.board.c3).toMatchObject({ tokens: [], buildings: [{ name: 'sawmill' }] });
  });
  test('Fortified: a building takes two hits, and one does nothing', () => {
    const two = [{ warrior: { c3: 3 } }, { sawmill: { c3: 1 }, workshop: { c3: 1 } }];
    const left = (traits: string[], dice: number) =>
      attacked(two, traits, dice).state.board.c3?.buildings.length;
    expect(left([], 1)).toBe(0);
    expect(left(['fortified'], 0)).toBe(2);
    expect(left(['fortified'], 1)).toBe(1);
    expect(left(['fortified'], 2)).toBe(1);
  });
  test('Hospitals: two warriors at the keep after losing two as defender', () => {
    const pieces = [{ warrior: { c3: 3 } }, { warrior: { c3: 2 }, keep: { c1: 1 } }];
    expect(attacked(pieces, ['hospitals'], 2).state.board.c1?.warriors[1]).toBe(2);
    expect(attacked(pieces, ['hospitals'], 1).state.board.c1?.warriors[1]).toBeUndefined();
  });
  test('2.8.1: a card given to it is discarded for a point, and one taken from it comes from the deck', () => {
    const swap = (run: (c: Ctx) => void) =>
      new Scene(['eyrie', BOT], (s) => deal(s, 0, 'ambush-fox-1'), run, autumnWorld);
    const given = swap((c) => giveCard(c, 0, 'ambush-fox-1', { zone: 'hand', seat: 1 })).state;
    expect(given.discard).toEqual(['ambush-fox-1']);
    expect(given.seats[1]?.score).toBe(1);
    const taken = swap((c) => void takeRandomCard(c, 1, { zone: 'hand', seat: 0 })).state;
    expect(taken.hands).toEqual([[expect.any(String), expect.any(String)], []]);
  });
});
