import { describe, expect, test } from 'vitest';
import type { FactionId } from '../../src/index.ts';
import { removePieces } from '../../src/rules/pieces.ts';
import { autumnWorld, deal, put, Scene } from '../scene.ts';
import { acts, phase, type Situation, setScore } from './table.ts';

const BOT = 'clockwork-duchy';
type Minister = 'captain' | 'marshal' | 'foremole' | 'brigadier' | 'banker' | 'mayor' | 'earl' | 'duchess';
const [FOX, RABBIT, BIRD] = ['tax-collector-fox-1', 'command-warren-rabbit-1', 'armorers-bird-1'];
const duchy = (
  name: 'birdsong' | 'daylight' | 'evening',
  { swayed = [], also, ...x }: Omit<Situation, 'bot'> & { swayed?: Minister[] },
) =>
  phase(name, {
    bot: BOT,
    ...x,
    also(s) {
      if (s.seats[0]) s.seats[0].own = { swayed };
      also?.(s);
    },
  });
const swayedIn = (s: Scene) => (s.state.seats[0]?.own as { swayed: string[] } | undefined)?.swayed;

describe('rootbotics 10: Drillbit Duchy', () => {
  test('10.4.3: two warriors, and one for each citadel and the Foremole', () => {
    const count = (x: Omit<Situation, 'bot'> & { swayed?: Minister[] }) => {
      const s = duchy('birdsong', { deck: [FOX], ...x });
      acts(s);
      return s.state.board.burrow?.warriors[0] ?? 0;
    };
    expect(count({})).toBe(2);
    // The example on page 21.
    const example = { pieces: [{ citadel: { c1: 1, c2: 1 } }], swayed: ['foremole' as const] };
    expect(count({ ...example, choice: { level: 'easy' } })).toBe(4);
    expect(count({ ...example, choice: { level: 'challenging' } })).toBe(6);
  });
  test('10.5.1: digs where the most slots are open, with four warriors', () => {
    const s = duchy('daylight', { pieces: [{ warrior: { burrow: 5 } }], order: FOX });
    const [dig] = acts(s);
    const at = dig?.split(':')[1] as string;
    expect(s.state.board[at]).toMatchObject({ tokens: [{ name: 'tunnel' }], warriors: { 0: 4 } });
    expect(s.state.board.burrow?.warriors[0]).toBe(1);
    const few = duchy('daylight', { pieces: [{ warrior: { burrow: 3 } }], order: FOX });
    expect(acts(few).filter((x) => x.startsWith('dig'))).toEqual([]);
  });
  test('10.5.1.I: with a bird, where the most enemy buildings and tokens are', () => {
    const s = duchy('daylight', {
      pieces: [{ warrior: { burrow: 4 } }, { roost: { c7: 1 }, warrior: { c2: 5 } }],
      order: BIRD,
    });
    expect(acts(s)[0]).toBe('dig:c7');
  });
  test('10.5.1.II: takes the tunnel from where the fewest warriors are', () => {
    const s = duchy('daylight', {
      pieces: [{ warrior: { burrow: 4, c2: 2, c3: 1, c4: 2 }, tunnel: { c2: 1, c3: 1, c4: 1 } }],
      order: FOX,
    });
    acts(s);
    expect(s.state.board.c3?.tokens).toEqual([]);
  });
  test('Overwhelm: twice, with three each', () => {
    const s = duchy('daylight', {
      pieces: [{ warrior: { burrow: 6 } }],
      order: FOX,
      choice: { traits: ['overwhelm'] },
    });
    expect(acts(s).filter((x) => x.startsWith('dig'))).toHaveLength(2);
    expect(s.state.board.burrow?.warriors[0] ?? 0).toBe(0);
  });
  test('10.5.3: a citadel with nine warriors in the supply, else a market, else a point', () => {
    const daylight = (warriors: number, citadels = {}) => {
      const s = duchy('daylight', {
        pieces: [{ warrior: { c5: warriors }, citadel: citadels }],
        order: RABBIT,
      });
      return acts(s).find((x) => x.startsWith('place') || x.startsWith('build'));
    };
    expect(daylight(11)).toBe('place:citadel:c5');
    expect(daylight(12)).toBe('place:market:c5');
    expect(daylight(3, { c1: 1, c3: 1, c4: 1 })).toBe('build:nowhere');
  });
  test('10.5.4: the ministers act from top to bottom', () => {
    const s = duchy('daylight', {
      pieces: [{ warrior: { c5: 4, burrow: 3 }, citadel: { c10: 1 } }],
      order: FOX,
      swayed: ['earl', 'mayor', 'brigadier', 'marshal'],
    });
    const [, , ...ministers] = ['', ...acts(s)];
    expect(ministers.map((x) => x.split(':')[0])).toEqual(['place', 'dig', 'remove']);
    expect(ministers[0]).toBe('place:warrior:c10');
    // The Mayor's point, and the Earl's for each citadel.
    expect(s.state.seats[0]?.score).toBe(1 + (s.state.seats[0]?.supply.citadel === 1 ? 2 : 1));
  });
  test('10.7.6: the Mayor takes a warrior from the Burrow where most of them are', () => {
    const from = (burrow: number) => {
      const s = duchy('daylight', {
        pieces: [{ warrior: { c5: 2, burrow } }],
        order: FOX,
        swayed: ['mayor'],
      });
      return acts(s).find((x) => x.startsWith('remove'));
    };
    expect(from(3)).toBe('remove:burrow');
    expect(from(2)).toBe('remove:c5');
  });
  test('10.6.1: lonely warriors rally at a building nearby, and all but four go home', () => {
    const s = duchy('evening', {
      pieces: [{ warrior: { c1: 2, c5: 6 }, market: { c5: 1 }, tunnel: { c5: 1 } }],
      order: FOX,
    });
    expect(acts(s).slice(0, 2)).toEqual(['move:c1', 'home:c5']);
    expect(s.state.board.c5?.warriors[0]).toBe(4);
    expect(s.state.board.burrow?.warriors[0]).toBe(4);
    const alone = duchy('evening', { pieces: [{ warrior: { c1: 2 } }], order: FOX });
    expect(acts(alone)[0]).toBe('home:c1');
  });
  test('10.6.3: sways the topmost minister of the suit, or the bottommost of all', () => {
    const sways = (order: string, swayed: Minister[]) => acts(duchy('evening', { order, swayed })).at(-1);
    expect(sways(FOX, ['captain'])).toBe('sway:brigadier');
    expect(sways(BIRD, ['captain'])).toBe('sway:duchess');
    expect(sways(FOX, ['captain', 'brigadier', 'earl', 'duchess'])).toBe('sway:baron');
  });

  const attack = (traits: string[], hand: string[], swayed: Minister[], others: FactionId[] = ['eyrie']) =>
    new Scene(
      [BOT, ...others],
      (s) => {
        s.turn.seat = 1;
        s.setup.clockwork = { [BOT]: { level: 'default', traits } };
        put(s, 0, 'market', 'c1');
        setScore(s, 0, 5);
        if (s.seats[0]) s.seats[0].own = { swayed };
        deal(s, 1, ...hand);
      },
      (c) =>
        removePieces(c, 'effect', [{ seat: 0, kind: 'building', name: 'market', count: 1, at: 'c1', by: 1 }]),
      autumnWorld,
    );
  test('10.2.1: a lost building costs the bottommost minister, or with Foundations one of its suit', () => {
    expect(swayedIn(attack([], [], ['captain', 'mayor']))).toEqual(['captain']);
    // Fox 1.
    expect(swayedIn(attack(['foundations'], [], ['captain', 'mayor']))).toEqual(['mayor']);
  });
  test('Investors: a card and a point lost, or a minister swayed', () => {
    const paid = attack(['investors'], [FOX], []);
    paid.answer(`discard:${FOX}`);
    expect(paid.state.seats[0]?.score).toBe(4);
    expect(paid.state.hands[1]).toEqual([]);
    const poor = attack(['investors'], [RABBIT], []);
    poor.answer('decline');
    expect(swayedIn(poor)).toEqual(['captain']);
  });
});
