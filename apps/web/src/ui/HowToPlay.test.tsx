import { LANDMARKS, mapFor } from '@root/engine';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { LANDMARK_BRIEFS } from '../lib/landmarks.ts';
import { HowToPlay } from './HowToPlay.tsx';

afterEach(cleanup);
const section = (name: string) => screen.queryByRole('region', { name, hidden: true })?.textContent;

test('the rules sheet explains the hirelings and landmarks of this table (Law 22 and 24)', () => {
  const map = mapFor('autumn', { suits: {}, tower: 'c6', landmarks: [{ id: 'treetop', at: 'c1' }] });
  render(<HowToPlay factions={['marquise']} map={map} hirelings={['patrol', 'divers']} />);
  expect(section('Hirelings')).toMatch(/4, 8 and 12 points.*Forest Patrol.*Otter Divers/);
  expect(section('Landmarks')).toMatch(/Elder Treetop/);
  expect(section('Landmarks')).toMatch(/Tower/);
});

test('a table without them has no word of them, and a map tells of its own', () => {
  render(<HowToPlay factions={['marquise']} map={mapFor('mountain', { suits: {} })} />);
  expect(section('Hirelings')).toBeUndefined();
  expect(section('Landmarks')).toBeUndefined();
});

test('every landmark is explained in a line', () => {
  for (const { id } of LANDMARKS) expect(LANDMARK_BRIEFS[id]?.length ?? 0, id).toBeGreaterThan(20);
});
