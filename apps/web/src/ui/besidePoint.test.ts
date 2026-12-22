import { afterEach, expect, test } from 'vitest';
import { besidePoint } from './besidePoint.ts';

afterEach(() => document.body.replaceChildren());

test('stays over the map, so that it never covers the list of choices next to it', () => {
  const map = document.createElement('div');
  map.dataset.map = '';
  map.getBoundingClientRect = () => new DOMRect(100, 50, 700, 500);
  document.body.append(map);
  expect(besidePoint({ x: 200, y: 100 }, 14)).toEqual({ left: 212, top: 114 });
  expect(besidePoint({ x: 780, y: 100 }, 14)).toEqual({ left: 800 - 288, top: 114 });
  // Next to the map there is nothing to keep clear of but the edge of the screen.
  expect(besidePoint({ x: innerWidth - 5, y: 100 }, 14)).toEqual({ left: innerWidth - 8 - 288, top: 114 });
});
