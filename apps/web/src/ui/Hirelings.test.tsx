import { HIRELINGS, STANDARD, setUp, startSession, viewFor } from '@root/engine';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { briefOf } from '../hirelings/brief.ts';
import { namesFor } from '../test/fixtures.ts';
import { Hirelings } from './Hirelings.tsx';

afterEach(cleanup);

test('Law 22.1: who has which hireling and for how long, and who is about to hire one', () => {
  const table = { ...STANDARD, hirelings: ['patrol', 'flotilla', 'spies'] };
  const game = startSession(setUp(['eyrie', 'alliance'], [1, 2, 3, 4], table));
  const { state } = game;
  const [mine, theirs, free] = state.hirelings ?? [];
  if (!mine || !theirs || !free || !state.hiring) throw new Error('no hirelings');
  Object.assign(mine, { controller: 0, left: 3 });
  Object.assign(theirs, { controller: 1, left: 1 });
  state.hiring.earned = { 0: 1, 1: 2 };
  const names = namesFor(game);
  render(<Hirelings view={viewFor(state, 0)} names={names} onCard={() => {}} />);

  const [first, second, third] = within(screen.getByRole('region', { name: 'Hirelings' }))
    .getAllByRole('button')
    .map((b) => b.textContent);
  expect(first).toMatch(/You.*They work for .*, for 3 more turns/);
  expect(second).toContain(`They work for ${names.seat(1)}, for 1 more turn.`);
  expect(third).toContain('Nobody has hired them yet.');
  expect(screen.getByText('You will hire a hireling at the end of your turn.')).toBeTruthy();
  expect(screen.getByText(`${names.seat(1)} will hire 2 hirelings at the end of their turn.`)).toBeTruthy();
});

test('whoever is choosing one needs no reminder, and many markers become a number', () => {
  const table = { ...STANDARD, hirelings: ['patrol', 'flotilla', 'spies'] };
  const game = startSession(setUp(['eyrie', 'alliance'], [1, 2, 3, 4], table));
  const { state } = game;
  const [mine] = state.hirelings ?? [];
  if (!mine || !state.hiring) throw new Error('no hirelings');
  Object.assign(mine, { controller: 0, left: 4 });
  state.hiring.earned = { 0: 1 };
  const view = viewFor(state, 0);
  view.waitingOn = [{ seat: 0, kind: 'hirelings.take', lawRef: '22.1.1' }];
  render(<Hirelings view={view} names={namesFor(game)} onCard={() => {}} />);
  expect(screen.queryByText(/will hire/)).toBeNull();
  const [first] = screen.getAllByRole('button');
  expect(first?.querySelectorAll('path[fill="#4c4a24"]')).toHaveLength(1);
  expect(first?.querySelector('b')?.textContent).toBe('4');
});

test('everyone sees which one acts now', () => {
  const table = { ...STANDARD, hirelings: ['patrol', 'flotilla', 'spies'] };
  const game = startSession(setUp(['eyrie', 'alliance'], [1, 2, 3, 4], table));
  const view = viewFor(game.state, 0);
  const second = view.hirelings?.[1]?.seat;
  if (second === undefined) throw new Error('no hirelings');
  view.waitingOn = [{ seat: 1, as: second, kind: 'hirelings.move', lawRef: '22.2' }];
  render(<Hirelings view={view} names={namesFor(game)} onCard={() => {}} />);
  expect(screen.getAllByRole('button').map((b) => b.textContent?.includes('They act now.'))).toEqual([
    false,
    true,
    false,
  ]);
});

test('without hirelings, there is nothing', () => {
  const game = startSession(setUp(['eyrie', 'alliance'], [1, 2, 3, 4]));
  const { container } = render(
    <Hirelings view={viewFor(game.state, 0)} names={namesFor(game)} onCard={() => {}} />,
  );
  expect(container.childElementCount).toBe(0);
});

test('each side of every card says in one line what it is good for', () => {
  for (const { front, demoted } of HIRELINGS)
    for (const { id } of [front, demoted]) expect(briefOf(id)?.length ?? 0, id).toBeGreaterThan(20);
});

test('the card of the Frog Tinkers lies open for everyone', () => {
  const table = { ...STANDARD, hirelings: ['roamers', 'flotilla', 'spies'] };
  const game = startSession(setUp(['eyrie', 'alliance'], [1, 2, 3, 4], table));
  const { state } = game;
  const [any] = state.hirelings ?? [];
  if (!any) throw new Error('no hirelings');
  Object.assign(any, { id: 'tinkers', controller: 0, left: 2 });
  Object.assign(any.state, { faction: 'tinkers', piles: { wares: ['ambush-fox-1'] } });
  render(<Hirelings view={viewFor(state, 1)} names={namesFor(game)} onCard={() => {}} />);
  expect(
    screen.getByRole('button', { name: /Frog Tinkers: Ambush! \(Fox\) can pay for crafting/ }),
  ).toBeTruthy();
});
