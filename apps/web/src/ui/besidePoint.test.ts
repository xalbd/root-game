import { afterEach, expect, test } from 'vitest';
import { aboveBoard, aboveCards, besideClearing, besidePoint } from './besidePoint.ts';

afterEach(() => document.body.replaceChildren());

function addMap() {
  const map = document.createElement('div');
  map.dataset.map = '';
  map.getBoundingClientRect = () => new DOMRect(100, 50, 700, 500);
  document.body.append(map);
  return map;
}

test('stays over the map, so that it never covers the list of choices next to it', () => {
  addMap();
  expect(besidePoint({ x: 200, y: 100 }, 14)).toEqual({ left: 212, top: 114 });
  expect(besidePoint({ x: 780, y: 100 }, 14)).toEqual({ left: 800 - 288, top: 114 });
  // Next to the map there is nothing to keep clear of but the edge of the screen.
  expect(besidePoint({ x: innerWidth - 5, y: 100 }, 14)).toEqual({ left: innerWidth - 8 - 288, top: 114 });
});

test('a question about a clearing leaves the pieces there in sight', () => {
  const map = addMap();
  const add = (id: string, rect: DOMRect) => {
    const clearing = document.createElement('div');
    clearing.dataset.drop = `clearing:${id}`;
    clearing.getBoundingClientRect = () => rect;
    map.append(clearing);
  };
  add('c1', new DOMRect(150, 100, 100, 100));
  add('c12', new DOMRect(650, 400, 100, 100));
  expect(besideClearing({ x: 200, y: 150 }, 4)).toEqual({ left: 254, top: 100 });
  expect(besideClearing({ x: 700, y: 450 }, 4)).toEqual({
    right: innerWidth - 646,
    bottom: innerHeight - 500,
  });
  // Not on a clearing.
  expect(besideClearing({ x: 400, y: 100 }, 4)).toEqual(besidePoint({ x: 400, y: 100 }, 4));
});

test('a question about cards leaves them in sight, and the map too if there is room', () => {
  addMap();
  const cards = document.createElement('div');
  cards.dataset.part = 'cards';
  cards.getBoundingClientRect = () => new DOMRect(500, 560, 500, 200);
  document.body.append(cards);
  expect(aboveCards({ x: 600, y: 700 }, 4)).toEqual({
    left: Math.min(808, innerWidth - 296),
    bottom: innerHeight - 556,
  });
  expect(aboveCards({ x: 200, y: 100 }, 4)).toBeNull();
});

test('a question about the items on a board leaves the board in sight', () => {
  const board = document.createElement('div');
  board.dataset.ownBoard = '';
  board.getBoundingClientRect = () => new DOMRect(0, 500, 800, 200);
  document.body.append(board);
  expect(aboveBoard({ x: 200, y: 620 }, 4)).toEqual({ left: 212, bottom: innerHeight - 496 });
  expect(aboveBoard({ x: 200, y: 100 }, 4)).toEqual(besideClearing({ x: 200, y: 100 }, 4));
});
