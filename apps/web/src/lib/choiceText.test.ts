import type { Option } from '@root/engine';
import { expect, test } from 'vitest';
import { choiceLabel, question } from './choiceText.ts';
import type { Choice } from './choose.ts';
import type { Names } from './names.ts';

const names = { seat: (n: number) => ['Ann', 'Bob'][n], card: () => 'Ambush! (Fox)' } as unknown as Names;

test('giving a card asks for a player, not for a hand', () => {
  const choices = [0, 1].map((seat): Choice => {
    const option = {
      id: `${seat}`,
      action: 'aid',
      label: 'Give Ambush! to',
      subject: { type: 'card', card: 'ambush-fox-1' },
      to: { at: 'hand', seat },
    } as Option;
    return { picks: { to: `hand:${seat}` }, options: [option] };
  });
  const known = { subject: 'card:ambush-fox-1' };
  expect(question('to', known, choices, 'Give Ambush! to', names)).toBe('Give Ambush! to whom?');
  expect(choices.map((c) => choiceLabel('to', c, names, 'vagabond'))).toEqual(['Ann', 'Bob']);
});
