import { expect, test } from 'vitest';
import { type Box, besidePlace } from './besidePlace.ts';

const box = (left: number, top: number, width: number, height: number): Box => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});
const map = box(0, 0, 800, 600);
const frame = { map, screen: box(0, -100, 1100, 800) };
const size = { width: 200, height: 80 };
const covers = (at: { left: number; top: number }, b: Box) =>
  at.left < b.right && at.left + size.width > b.left && at.top < b.bottom && at.top + size.height > b.top;

test('it lies beside the place, clear of whatever else matters', () => {
  const place = box(300, 250, 120, 100);
  const above = { box: box(300, 120, 120, 100), weight: 2 };
  const below = { box: box(300, 380, 120, 100), weight: 2 };
  const at = besidePlace(size, place, frame, [above, below]);
  for (const b of [place, above.box, below.box]) expect(covers(at, b)).toBe(false);
});

test.each([
  ['top left', box(0, 0, 120, 100)],
  ['bottom right', box(680, 500, 120, 100)],
])('in the corner at the %s it stays in the frame and off the place', (_, place) => {
  const at = besidePlace(size, place, frame, []);
  expect(covers(at, place)).toBe(false);
  expect(at.left).toBeGreaterThanOrEqual(0);
  expect(at.top).toBeGreaterThanOrEqual(0);
  expect(at.left + size.width).toBeLessThanOrEqual(800);
  expect(at.top + size.height).toBeLessThanOrEqual(600);
});

test('if something has to be covered, it is what matters least', () => {
  const place = box(300, 250, 120, 100);
  const all = [box(0, 0, 800, 250), box(0, 350, 800, 250), box(420, 250, 380, 100)];
  const at = besidePlace(size, place, frame, [
    ...all.map((b) => ({ box: b, weight: 20 })),
    { box: box(0, 250, 300, 100), weight: 1 },
  ]);
  expect(at.left + size.width).toBeLessThanOrEqual(300);
});

test('it lies partly beside the map rather than on another place there', () => {
  const place = box(680, 250, 120, 100);
  const others = [box(560, 120, 240, 100), box(420, 250, 230, 100), box(560, 380, 240, 100)];
  const at = besidePlace(size, place, frame, [...others.map((b) => ({ box: b, weight: 4 }))]);
  for (const b of [place, ...others]) expect(covers(at, b)).toBe(false);
  expect(at.left + size.width).toBeGreaterThan(800);
  expect(at.left + size.width).toBeLessThanOrEqual(1100);
});
