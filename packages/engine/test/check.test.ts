import { describe, expect, test } from 'vitest';
import drawing from '../../../docs/check/autumn-map.svg?raw';
import readme from '../../../docs/check/README.md?raw';
import { autumn as map } from '../src/content/autumn.ts';
import { baseDeck } from '../src/content/baseDeck.ts';
import { forestOutline } from '../src/content/forests.ts';
import { quests } from '../src/content/quests.ts';
import { drawCount, SYMPATHY_TRACK } from '../src/factions/alliance/board.ts';
import { TRACKS } from '../src/factions/marquise/board.ts';
import { CHARACTERS, STEPS } from '../src/factions/vagabond/board.ts';
import { SPECIAL } from '../src/factions/vagabond/special.ts';
import type { CardInfo } from '../src/index.ts';
import { put, Scene } from './scene.ts';

/* docs/check is what people compare with their own copy of the game. These tests keep it equal to the data. */

/** The body of the table that starts with this header, row by row. */
function table(header: string): string[][] {
  const lines = readme.split('\n');
  const start = lines.indexOf(header);
  if (start < 0) throw new Error(`no table ${header}`);
  const body = lines.slice(start + 2);
  const end = body.findIndex((line) => !line.startsWith('|'));
  return body.slice(0, end < 0 ? undefined : end).map((line) =>
    line
      .split('|')
      .slice(1, -1)
      .map((x) => x.trim()),
  );
}
/** The cells of a table with one column per suit, as "suit | text". */
const bySuit = (header: string) => {
  const suits = header
    .split('|')
    .slice(1, -1)
    .map((s) => s.trim().toLowerCase());
  return table(header).flatMap((row) => row.flatMap((cell, i) => (cell ? [`${suits[i]} | ${cell}`] : [])));
};

type Cost = Extract<CardInfo, { kind: 'item' }>['cost'];
/** "2 fox", "fox, rabbit, mouse" or "4 of any suit" */
const written = (cost: Cost) =>
  [...Map.groupBy(cost, (suit) => suit)]
    .map(([suit, { length: n }]) => (suit === 'any' ? `${n} of any suit` : n > 1 ? `${n} ${suit}` : suit))
    .join(', ');
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

describe('the checklist lists the same', () => {
  test('the tracks of the Marquise', () => {
    const row = (name: string, numbers: number[]) => [name, ...numbers.map(String)];
    const { sawmill, workshop, recruiter } = TRACKS.points;
    expect(table('| | 1st | 2nd | 3rd | 4th | 5th | 6th |')).toEqual([
      row('Wood cost', TRACKS.cost),
      row('Sawmill points', sawmill),
      row('Workshop points', workshop),
      row('Recruiter points', recruiter),
    ]);
    const draws = readme.match(
      /Extra card draws: with the (\d)rd recruiter built, and again with the (\d)th\./,
    );
    expect(draws?.slice(1).map(Number)).toEqual(TRACKS.extraDraws);
  });
  test('the sympathy track of the Alliance', () => {
    const { cost, points } = SYMPATHY_TRACK;
    expect(table('| | 1st | 2nd | 3rd | 4th | 5th | 6th | 7th | 8th | 9th | 10th |')).toEqual([
      ['Supporters to spend', ...cost.map(String)],
      ['Points', ...points.map(String)],
    ]);
    expect(readme).toContain('Extra card draws: one for each base on the map.');
    const s = new Scene(['alliance', 'birds'], (x) => put(x, 0, 'base-fox', 'a1'));
    expect(drawCount(s.g, 0)).toBe(2);
  });
  test('the relationships of the Vagabond', () => {
    const ours = Object.values(STEPS).map(({ aids, points }) => [String(aids), String(points)]);
    expect(table('| Moving to | Cards aided that turn | Points |').map((row) => row.slice(1))).toEqual(ours);
  });
  test('the characters of the Vagabond', () => {
    const names = { steal: 'Steal', dayLabor: 'Day Labor', hideout: 'Hideout' };
    expect(table('| Character | Starting items | Special action | Exhausts |')).toEqual(
      Object.values(CHARACTERS).map(({ name, items, action }) => [
        name,
        items.join(', '),
        names[action],
        SPECIAL[action].pays,
      ]),
    );
  });
  test('forests', () => {
    expect(table('| Forest | Clearings |')).toEqual(
      map.forests.map((f) => [f.id, f.clearings.map((c) => c.slice(1)).join(', ')]),
    );
  });
  test('quests', () => {
    const ours = quests.map((q) => `${q.suit} | ${q.name}: ${q.items.join(', ')}`);
    expect(bySuit('| Fox | Rabbit | Mouse |').toSorted()).toEqual(ours.toSorted());
  });
  test('item cards', () => {
    const ours = baseDeck.flatMap((c) =>
      c.kind === 'item'
        ? [{ card: `${c.suit} | ${c.name}: ${written(c.cost)} (${c.points})`, item: c.item }]
        : [],
    );
    expect(bySuit('| Bird | Fox | Rabbit | Mouse |').toSorted()).toEqual(ours.map((x) => x.card).toSorted());
  });
  test('cards with an effect, with their copies', () => {
    const effects = baseDeck.flatMap((c) => (c.kind === 'effect' ? [c] : []));
    const ours = [...Map.groupBy(effects, (c) => c.effect).values()].flatMap(([c, ...more]) =>
      c ? [[title(c.suit), c.name, String(1 + more.length), written(c.cost)]] : [],
    );
    expect(table('| Suit | Card | Copies | Cost |')).toEqual(ours);
  });
  test('the rest of the deck', () => {
    expect(readme).toContain(
      'Plus 5 ambush cards (2 bird, 1 of each other suit) and 4 dominance cards. That makes 54.',
    );
  });
});

describe('the drawing shows the same', () => {
  const number = '(\\d+)';
  const all = (pattern: string) => [...drawing.matchAll(new RegExp(pattern, 'g'))].map((m) => m.slice(1));
  const clearings = all(
    `<circle cx="${number}" cy="${number}"[^\\n]*\\n<text[^>]*>${number}</text><text[^>]*>(\\w+)</text><text[^>]*>${number} slots?(, R)?<`,
  ).map(([x, y, id, suit, slots, ruin]) => ({
    id: `c${id}`,
    suit: suit?.toLowerCase(),
    slots: Number(slots),
    ruin: !!ruin,
    at: { x: Number(x), y: Number(y) },
  }));
  const at = (id: string) => clearings.find((c) => c.id === id)?.at ?? expect.fail(`${id} is not drawn`);
  const lines = (color: string) =>
    all(`<line x1="${number}" y1="${number}" x2="${number}" y2="${number}" stroke="${color}"`).map((ends) => {
      const [x1, y1, x2, y2] = ends.map(Number);
      const find = (x?: number, y?: number) => clearings.find((c) => c.at.x === x && c.at.y === y)?.id;
      return [find(x1, y1), find(x2, y2)].toSorted().join('-');
    });
  const pairs = (list: [string, string][]) => list.map((p) => p.toSorted().join('-')).toSorted();

  test('clearings, with suits, slots and ruins', () => {
    expect(clearings.map(({ at: _, ...c }) => c)).toEqual(map.clearings.map(({ x: _x, y: _y, ...c }) => c));
  });
  test('paths and river', () => {
    expect(lines('#6b5b45').toSorted()).toEqual(pairs(map.paths));
    expect(lines('#7fb2d6').toSorted()).toEqual(pairs(map.rivers));
  });
  test('forests, each letter among its own clearings', () => {
    const letters = all(`<text x="${number}" y="${number}"[^>]*>([A-G])</text>`);
    expect(letters.map(([, , id]) => id)).toEqual(map.forests.map((f) => f.id));
    for (const [x, y, id] of letters) {
      const outline = forestOutline(map, id as string).map(at);
      const turns = outline.map((a, i) => {
        const b = outline[(i + 1) % outline.length] as typeof a;
        return Math.atan2(
          (a.x - Number(x)) * (b.y - Number(y)) - (a.y - Number(y)) * (b.x - Number(x)),
          (a.x - Number(x)) * (b.x - Number(x)) + (a.y - Number(y)) * (b.y - Number(y)),
        );
      });
      // Once around the letter: the clearings enclose it.
      expect(Math.abs(turns.reduce((a, b) => a + b)), `forest ${id}`).toBeCloseTo(2 * Math.PI);
    }
  });
  test('our own positions keep every clearing on the same side of every other', () => {
    const span = 2000;
    for (const a of map.clearings) {
      for (const b of map.clearings) {
        const [p, q] = [at(a.id), at(b.id)];
        if (q.x - p.x > span / 8) expect(b.x, `${a.id} left of ${b.id}`).toBeGreaterThan(a.x);
        if (q.y - p.y > span / 8) expect(b.y, `${a.id} above ${b.id}`).toBeGreaterThan(a.y);
      }
    }
  });
});
