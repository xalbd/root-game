import type { PlayerView, SeatView } from '@root/engine';
import { alliesOf, goalOf } from './goal.ts';
import { count, type Names } from './names.ts';

/** About as many points as a good turn brings late in a game. */
const NEAR = 5;

/** Why this player may soon win, or null if they are not that close. */
export function nearWin(seat: SeatView, view: PlayerView, names: Names): string | null {
  const { victory, score } = seat;
  if (view.winners.length > 0 || victory.type === 'coalition') return null;
  const isYou = seat.seat === view.you;
  const allies = alliesOf(seat, view).map((a) => (a.seat === view.you ? 'you' : names.seat(a.seat)));
  const who = isYou ? 'You' : names.seat(seat.seat);
  const together = allies.length > 0 ? `, together with ${allies.join(' and ')}` : '';
  if (victory.type === 'points') {
    const left = view.targetScore - score;
    if (left > NEAR) return null;
    return `${who} ${isYou ? 'need' : 'needs'} only ${count(left, 'more point', 'more points')} to win${together}`;
  }
  const goal = goalOf(seat, view, names);
  if (!goal?.isMet) return null;
  const what = victory.suit === 'bird' ? 'two opposite corners' : `three ${victory.suit} clearings`;
  return isYou
    ? `You win at the start of your next Birdsong if you still rule ${what}${together}`
    : `${who} wins at the start of their next Birdsong if they still rule ${what}${together}`;
}

/** The same in a few words for their board, and what is missing if they don't win by points. */
export function wayToWin(
  seat: SeatView,
  view: PlayerView,
  names: Names,
): { text: string; isNear: boolean } | null {
  const { victory, score } = seat;
  if (view.winners.length > 0) return null;
  const isYou = seat.seat === view.you;
  const isNear = nearWin(seat, view, names) !== null;
  if (victory.type === 'points')
    return isNear ? { text: `${count(view.targetScore - score, 'point')} from winning`, isNear } : null;
  if (victory.type === 'coalition') {
    const ally = view.seats.find((s) => s.seat === victory.with);
    return {
      text: `${isYou ? 'You win' : 'Wins'} if ${victory.with === view.you ? 'you win' : `${names.seat(victory.with)} wins`}`,
      isNear: ally !== undefined && nearWin(ally, view, names) !== null,
    };
  }
  if (isNear)
    return {
      text: isYou ? 'You win when your next turn begins' : 'Wins when their next turn begins',
      isNear,
    };
  const what = victory.suit === 'bird' ? 'two opposite corners' : `three ${victory.suit} clearings`;
  return { text: isYou ? `Rule ${what} to win` : `Has to rule ${what} to win`, isNear };
}
