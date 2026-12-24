import type { Option, Seat } from '@root/engine';
import { battleNotes, rangeOf, rangeText } from '../lib/forecast.ts';
import type { Names } from '../lib/names.ts';
import { PlayerMark } from './PlayerMark.tsx';

interface Props {
  option: Option;
  you: Seat;
  names: Names;
}

/** What the dice may bring, for whoever is about to attack. */
export function Forecast({ option: { battle, target }, you, names }: Props) {
  if (!battle || target === undefined) return null;
  const side = (seat: Seat, role: 'attacker' | 'defender') => (
    <div className="flex items-center gap-1.5 rounded-md bg-track px-1.5 py-1">
      <PlayerMark faction={names.faction(seat)} className="size-6" />
      <p className="text-xs leading-tight">
        {seat === you ? 'You deal' : `${names.seat(seat)} deals`}{' '}
        <strong className="block text-sm leading-tight font-bold whitespace-nowrap">
          {rangeText(rangeOf(battle, role))}
        </strong>
      </p>
    </div>
  );
  return (
    <div data-forecast="" className="grid grid-cols-2 gap-1.5">
      {side(battle.attacker ?? you, 'attacker')}
      {side(target, 'defender')}
    </div>
  );
}

/** Why, and what else may happen. */
export const ForecastNotes = ({ option: { battle, target }, you, names }: Props) =>
  battle &&
  target !== undefined && (
    <ul className="text-xs leading-snug">
      {battleNotes(battle, you, target, names).map((text) => (
        <li key={text}>{text}</li>
      ))}
    </ul>
  );
