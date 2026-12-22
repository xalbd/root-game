import { describe, expect, test } from 'vitest';
import readme from '../../../../docs/check/README.md?raw';
import { drawCount, eveningPoints, ROOSTS_TRACK } from '../../src/factions/eyrie/board.ts';
import { eyrie } from '../../src/factions/eyrie/index.ts';
import type { FactionId, GameState } from '../../src/index.ts';
import { put, Scene } from '../scene.ts';
import { roosts, said, summaryOf, warriors } from './table.ts';

const settingUp = (factions: FactionId[], arrange: (s: GameState) => void = () => {}) =>
  new Scene(factions, arrange, (c) => c.push('eyrie.setup', 'start', { seat: factions.indexOf('eyrie') }));

describe('setup', () => {
  test('law 7.3.1 and 7.3.5: 20 warriors and 7 roosts', () => {
    expect(eyrie.pieces).toEqual({
      warrior: { kind: 'warrior', count: 20 },
      roost: { kind: 'building', count: 7 },
    });
    const s = settingUp(['eyrie', 'mice']).answer('start:a1');
    expect(s.state.seats[0]?.supply).toEqual({ warrior: 14, roost: 6 });
  });
  test('law 7.3.2: any corner if nobody has started in one, with a roost and six warriors', () => {
    const s = settingUp(['eyrie', 'mice']);
    expect(s.asked).toEqual(['0 eyrie.corner']);
    expect(s.options().toSorted()).toEqual(['start:a1', 'start:a3', 'start:c1', 'start:c3']);
    s.answer('start:c1');
    expect(s.state.seats[0]?.home).toBe('c1');
    expect(roosts(s)).toEqual(['c1']);
    expect(warriors(s, 'c1')).toBe(6);
  });
  test('law 7.3.2: opposite another start if possible, which can leave no choice', () => {
    const s = settingUp(['eyrie', 'cats'], (x) => {
      if (x.seats[1]) x.seats[1].home = 'a3';
    });
    expect(s.asked).toEqual(['0 eyrie.leader']);
    expect(s.state.seats[0]?.home).toBe('c1');
  });
  test('law 7.3.2: a choice between the corners opposite two others', () => {
    const s = settingUp(['eyrie', 'cats', 'mice'], (x) => {
      if (x.seats[1]) x.seats[1].home = 'a3';
      if (x.seats[2]) x.seats[2].home = 'a1';
    });
    expect(s.options().toSorted()).toEqual(['start:c1', 'start:c3']);
  });
  test('law 7.3.2: any free corner if the opposite ones are taken, or if others didn’t start in corners', () => {
    const taken = settingUp(['eyrie', 'cats', 'mice'], (x) => {
      if (x.seats[1]) x.seats[1].home = 'a3';
      if (x.seats[2]) x.seats[2].home = 'c1';
    });
    expect(taken.options().toSorted()).toEqual(['start:a1', 'start:c3']);
    const inside = settingUp(['eyrie', 'cats'], (x) => {
      if (x.seats[1]) x.seats[1].home = 'b2';
    });
    expect(inside.options()).toHaveLength(4);
  });
  test('law 7.3.3 and 7.3.4: any of the four leaders, whose viziers go to their columns', () => {
    const viziers = {
      builder: ['recruit', 'move'], // 7.8.1
      charismatic: ['recruit', 'battle'], // 7.8.2
      commander: ['move', 'battle'], // 7.8.3
      despot: ['move', 'build'], // 7.8.4
    };
    for (const [leader, columns] of Object.entries(viziers)) {
      const s = settingUp(['eyrie', 'mice']).answer('start:a1');
      expect(s.options()).toEqual(Object.keys(viziers).map((x) => `leader:${x}`));
      s.answer(`leader:${leader}`);
      const { decree, leadersLeft, turmoilCost, ...rest } = summaryOf(s);
      expect(rest).toEqual({ leader, points: 0, draw: 1 });
      expect(leadersLeft).toEqual(Object.keys(viziers).filter((x) => x !== leader));
      expect(turmoilCost).toBe(2);
      for (const [name, cards] of Object.entries(decree)) {
        expect(cards).toEqual(columns.includes(name) ? [{ card: null, suit: 'bird', done: false }] : []);
      }
      expect(said(s)).toEqual([{ type: 'leaderChosen', leader }]);
    }
  });
});

describe('the Roosts track', () => {
  const board = readme.slice(readme.indexOf('**Eyrie Dynasties**'), readme.indexOf('**Woodland Alliance**'));
  test('docs/check lists the same numbers', () => {
    const cells = board.match(/\| Points each Evening \|(.*)\|/)?.[1]?.split('|');
    expect(cells?.map(Number)).toEqual(ROOSTS_TRACK.points);
    const draws = board.match(/at (\d+) roosts, and again at (\d+)/)?.slice(1);
    expect(draws?.map(Number)).toEqual(ROOSTS_TRACK.extraDraws);
  });
  test('law 7.6.1 and 7.6.2: points and cards by roosts on the map', () => {
    const places = ['a1', 'c1', 'a3', 'c3', 'b2', 'c2', 'b3'];
    const track = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
      const { g } = new Scene(['eyrie', 'mice'], (x) => {
        for (const at of places.slice(0, n)) put(x, 0, 'roost', at);
      });
      return [eveningPoints(g, 0), drawCount(g, 0)];
    });
    expect(track.map(([points]) => points)).toEqual([0, 0, 1, 2, 3, 4, 4, 5]);
    expect(track.map(([, draw]) => draw)).toEqual([1, 1, 1, 2, 2, 2, 3, 3]);
  });
});
