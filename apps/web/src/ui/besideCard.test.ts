import { expect, test } from 'vitest';
import { besideCard } from './besideCard.ts';

const SCREEN = { width: 1440, height: 900 };
const box = (left: number, top: number) => ({ left, top, right: left + 90, bottom: top + 24 });

test.each([
  ['on your board', box(720, 700)],
  ['on another player in the top left corner', box(20, 90)],
  ['on the discard pile in the top right corner', box(1330, 20)],
  ['at the right of your board', box(1345, 860)],
])('a card %s is enlarged on the screen, without covering what it belongs to', (_, at) => {
  for (const isWide of [false, true]) {
    const { left, top, width, height } = besideCard(at, SCREEN, 16, isWide);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(left + width).toBeLessThanOrEqual(SCREEN.width);
    expect(top + height).toBeLessThanOrEqual(SCREEN.height);
    const covers = left < at.right && left + width > at.left && top < at.bottom && top + height > at.top;
    expect(covers).toBe(false);
  }
});
