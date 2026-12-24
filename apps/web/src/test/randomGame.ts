import { applyIntent, type Decision, type Json, type Param, type Session } from '@root/engine';
import { decisionOf } from './fixtures.ts';

/** Goes on with a game by chance, but does something useful more often than not. */
export function playAtRandom(
  start: Session,
  seed: number,
  steps: number,
  onAsked: (d: Decision, game: Session) => void = () => {},
): Session {
  let game = start;
  const pick = dice(seed);
  for (let i = 0; i < steps && game.state.winners.length === 0; i++) {
    const d = decisionOf(game);
    onAsked(d, game);
    const useful = d.options.filter((o) => !o.causesTurmoil && o.action !== 'end');
    const choices = useful.length > 0 && pick(6) > 0 ? useful : d.options;
    const option = choices[pick(choices.length)];
    const param = anyParam(option?.param, pick);
    const intent = {
      decisionId: d.id,
      optionId: option?.id ?? '',
      ...(param === undefined ? {} : { param }),
    };
    const r = applyIntent(game, d.seat, intent);
    if (!r.ok) throw new Error(`${option?.id}: ${r.error}`);
    game = r.session;
  }
  return game;
}

function dice(seed: number) {
  let x = seed;
  return (sides: number) => {
    x = (x * 48271) % 2147483647;
    return x % sides;
  };
}
function anyParam(p: Param | undefined, pick: (sides: number) => number): Json | undefined {
  if (p?.type === 'count') return p.min + pick(p.max - p.min + 1);
  if (p?.type === 'subset') {
    const chosen: string[] = [];
    for (const key of p.of) {
      const fits = (p.atMost ?? []).every(
        ({ count, of }) => !of.includes(key) || chosen.filter((x) => of.includes(x)).length < count,
      );
      if (fits && chosen.length < p.size) chosen.push(key);
    }
    return chosen;
  }
  if (!p) return undefined;
  let left = p.total;
  const take = Object.entries(p.max).map(([key, max]) => {
    const n = Math.min(left, max);
    left -= n;
    return [key, n] as const;
  });
  return Object.fromEntries(take.filter(([, n]) => n > 0));
}
