import { getCard } from '../content/index.ts';
import type { Ctx, FrameHandler } from '../core/runtime.ts';
import type { ClearingId, Frame, Hits, Option, Seat } from '../core/types.ts';
import { cardMatches, maxRolledHits, warriorsAt } from './queries.ts';

type Battle = { attacker: Seat; defender: Seat; at: ClearingId; ambush: string | null };
const data = (f: Frame) => f.data as Battle;

/** Law 4.3. Steps follow the Law's own order, so each effect has an obvious place to go. */
export const battle: FrameHandler = {
  enter(c, f) {
    const b = data(f);
    switch (f.step) {
      case 'start':
        c.emit({ type: 'battleStarted', attacker: b.attacker, defender: b.defender, at: b.at });
        return c.goto('ambush');
      case 'ambush': // 4.3.1
        return askForAmbush(c, b, b.defender, false) ? undefined : c.goto('roll');
      case 'foil': // 4.3.1.1
        return askForAmbush(c, b, b.attacker, true) ? undefined : c.goto('ambushHits');
      case 'ambushHits': // 4.3.1.2
        dealHits(c, b, [{ to: b.attacker, by: b.defender, hits: 2 }]);
        return c.goto('afterAmbush');
      case 'afterAmbush':
        // Its own step, because effects such as Field Hospitals resolve before this check.
        return c.goto(warriorsAt(c.s, b.at, b.attacker) === 0 ? 'end' : 'roll');
      case 'roll':
        roll(c, b);
        return c.goto('end');
      case 'end':
        c.emit({ type: 'battleEnded', attacker: b.attacker, defender: b.defender, at: b.at });
        return c.pop();
      default:
        throw new Error(`unknown battle step ${f.step}`);
    }
  },
  answer(c, f, d, o) {
    const b = data(f);
    const foil = f.step === 'foil';
    if (o.subject?.type !== 'card') {
      c.emit({ type: 'ambushDeclined', seat: d.seat, foil });
      return c.goto(foil ? 'ambushHits' : 'roll');
    }
    const { card } = o.subject;
    c.emit({ type: 'ambushPlayed', seat: d.seat, card, foil });
    c.emit({
      type: 'cardMoved',
      card,
      from: { zone: 'hand', seat: d.seat },
      to: { zone: 'discard' },
    });
    c.goto(foil ? 'roll' : 'foil', { ...b, ambush: card });
  },
};

/**
 * Ask whenever the player holds any card at all. Asking only when they hold an ambush would tell everyone
 * else that they do. An empty hand is public (Law 1.2.1), so skipping then gives nothing away.
 */
function askForAmbush(c: Ctx, b: Battle, seat: Seat, foil: boolean): boolean {
  const hand = c.s.hands[seat] ?? [];
  if (hand.length === 0) return false;
  const playable: Option[] = hand
    .filter((id) => getCard(id).kind === 'ambush' && cardMatches(c.s, id, b.at))
    .map((id) => ({
      id: `play:${id}`,
      action: 'ambush',
      label: `Play ${getCard(id).name}`,
      subject: { type: 'card', card: id },
      from: { at: 'hand', seat },
      to: { at: 'discard' },
    }));
  c.ask({
    seat,
    kind: foil ? 'battle.foil' : 'battle.ambush',
    lawRef: foil ? '4.3.1.1' : '4.3.1',
    prompt: foil
      ? 'You were ambushed. Foil it with an ambush of your own?'
      : 'You are being attacked. Play an ambush?',
    options: [...playable, { id: 'decline', action: 'decline', label: foil ? 'Take the hits' : 'No ambush' }],
    unavailable:
      playable.length === 0
        ? [
            {
              action: 'ambush',
              reason: "You have no ambush card matching this clearing's suit.",
              lawRef: foil ? '4.3.1.1' : '4.3.1',
            },
          ]
        : [],
  });
  return true;
}

function roll(c: Ctx, b: Battle) {
  const dice: [number, number] = [c.rollDie(), c.rollDie()];
  const cap = (rolled: number, seat: Seat, extra: number): Hits => ({
    rolled,
    capped: Math.min(rolled, maxRolledHits(c.s, seat, b.at)),
    extra,
  });
  // 4.3.5.2: a defender with no warriors takes an extra hit.
  const defenseless = warriorsAt(c.s, b.at, b.defender) === 0 ? 1 : 0;
  const hits = {
    attacker: cap(Math.max(...dice), b.attacker, defenseless),
    defender: cap(Math.min(...dice), b.defender, 0),
  };
  c.emit({ type: 'diceRolled', attacker: b.attacker, defender: b.defender, dice, hits });
  dealHits(c, b, [
    { to: b.defender, by: b.attacker, hits: hits.attacker.capped + hits.attacker.extra },
    { to: b.attacker, by: b.defender, hits: hits.defender.capped + hits.defender.extra },
  ]);
}

/** Law 4.3.6. Both sides' hits land together: remove everything first, then resolve what follows. */
function dealHits(c: Ctx, b: Battle, sides: { to: Seat; by: Seat; hits: number }[]) {
  const losses = sides.map((x) => ({
    ...x,
    count: Math.min(x.hits, warriorsAt(c.s, b.at, x.to)),
  }));
  for (const { to, by, count } of losses) {
    if (count > 0) c.emit({ type: 'warriorsRemoved', seat: to, actor: by, at: b.at, count });
  }
  // Practice rule, not in the Law: warriors score, so that a game with nothing else in it can end.
  c.score(losses.map(({ by, count }) => ({ seat: by, points: count, reason: 'practice: warriors removed' })));
}
