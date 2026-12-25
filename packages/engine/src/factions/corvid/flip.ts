import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { takeRandomCard } from '../../rules/cards.ts';
import { inClearing, removePieces } from '../../rules/pieces.ts';
import { enemyPlayersOf, isPresent, mayChange, warriorsAt } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { type Choices, orElse, unavailable } from '../choices.ts';
import { blast } from './blast.ts';
import { PLOT, type Plot } from './board.ts';
import { say } from './plots.ts';
import { faceDown, faceUp, plotAt } from './state.ts';

const LAW = '13.4.2';
const EFFECTS: Record<Plot, string> = {
  bomb: 'It removes every enemy piece there, and then itself.',
  snare: 'Enemies can no longer place pieces there or move out.',
  extortion: 'You take a random card from each enemy there.',
  raid: 'It does nothing until it is removed.',
};

export function flipOptions(g: Game, seat: Seat): Choices {
  const points = faceUp(g, seat).length + 1;
  const options = faceDown(g, seat)
    .filter((at) => warriorsAt(g, at, seat) > 0 && mayChange(g, seat, at))
    .map((at): Option => {
      const plot = plotAt(g, seat, at)?.plot as Plot;
      return {
        id: `flip:${at}`,
        action: 'flip',
        label: `Flip the ${plot}`,
        subject: { type: 'piece', seat, kind: 'token', name: PLOT },
        to: inClearing(at),
        points,
        consequences: [EFFECTS[plot]],
      };
    });
  return orElse(options, () =>
    unavailable('flip', 'You have no face-down plot in a clearing with one of your warriors.', LAW),
  );
}

export function takeFlip(c: Ctx, seat: Seat, o: Option) {
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no plot`);
  const at = o.to.clearing;
  const plot = plotAt(c, seat, at)?.plot;
  if (!plot) throw new Error(`there is no plot in ${at}`);
  say(c, seat, { type: 'flipped', at, plot });
  score(c, [{ seat, points: faceUp(c, seat).length, reason: 'face-up plots' }]);
  if (plot === 'bomb') c.push('corvid.bomb', 'blast', { seat, at } satisfies Bomb);
  if (plot === 'extortion') extort(c, seat, at);
}

/** Law 13.7.3. */
function extort(c: Ctx, seat: Seat, at: ClearingId) {
  for (const enemy of enemyPlayersOf(c, seat))
    if (isPresent(c, at, enemy)) takeRandomCard(c, enemy, { zone: 'hand', seat });
}

type Bomb = { seat: Seat; at: ClearingId };
/** Law 13.7.1. */
export const bomb: FrameHandler = {
  enter(c, f) {
    const { seat, at } = f.data as Bomb;
    if (f.step === 'blast') {
      c.goto('gone');
      return blast(c, seat, at);
    }
    c.pop();
    // What the blast set off may have moved it away.
    if (plotAt(c, seat, at)?.plot !== 'bomb') return;
    c.emit({ type: 'named', seat, name: 'Bomb' });
    removePieces(c, 'effect', [{ seat, kind: 'token', name: PLOT, count: 1, at, by: seat }]);
  },
};
