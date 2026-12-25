import { getCard } from '../content/index.ts';
import type { Option } from '../core/decisions.ts';
import type { RemovedGroup } from '../core/events.ts';
import { decider, isHireling } from '../core/hirelings.ts';
import type { Battle, Ctx, Fled, FrameHandler, SideName } from '../core/module.ts';
import type { CardId, Frame, Seat } from '../core/types.ts';
import { askWhereTo, banish } from './banish.ts';
import { answerBattleAction, askForBattleAction } from './battleActions.ts';
import {
  ASKED_ANYWAY,
  askForCard,
  consequence,
  discard,
  helperNote,
  spend,
  subjectCard,
  useHelper,
} from './cards.ts';
import { absorbers, assign, assignAtRandom, losses } from './hits.ts';
import { allSources, factionOf, first, isAutomaton, sourcesOf } from './hooks.ts';
import {
  addHits,
  attackersRemain,
  certainHits,
  firstHitIgnored,
  highRollTaker,
  ignoreHits,
  isAmbushAt,
  isDefenseless,
  maxRolled,
  mayAmbush,
  other,
  totalHits,
  whatStopsRolled,
} from './inBattle.ts';
import { inClearing, movePieces, removePieces } from './pieces.ts';
import { handOf, isPresent, matchesClearing, suitsOf } from './queries.ts';
import { runTriggers } from './triggers.ts';

const data = (f: Frame) => f.data as Battle;
const SIDES = ['attacker', 'defender'] as const;

/** Law 4.3. Steps follow the Law's own order, so each effect has an obvious place to go. */
export const battle: FrameHandler = {
  enter(c, f) {
    const b = data(f);
    const { attacker, defender, at } = b;
    switch (f.step) {
      case 'start': {
        const toll = b.paid ? undefined : tollFor(c, b);
        if (toll) return askForToll(c, b, toll) ? undefined : c.pop();
        c.emit({ type: 'battleStarted', attacker, defender, at });
        if (b.ally !== null) c.emit({ type: 'battleJoined', seat: b.ally, attacker, at });
        for (const seat of b.guards ?? [])
          c.emit({ type: 'battleJoined', seat, attacker, at, defends: defender });
        c.goto('ambush');
        const triggers = allSources(c).flatMap(({ hooks, self }) => hooks.onBattleStart?.(c, self, b) ?? []);
        return runTriggers(c, triggers, null);
      }
      case 'ambush': // 4.3.1
        if (!mayAmbush(c, b)) return c.goto('beforeRoll');
        return askForAmbush(c, b, defender, false) ? undefined : c.goto('beforeRoll');
      case 'foil': // 4.3.1.1
        if (isHireling(c.s, attacker)) return c.goto('ambushHits'); // 22.3.5
        return askForAmbush(c, b, attacker, true) ? undefined : c.goto('ambushHits');
      case 'ambushHits': // 4.3.1.2
        b.incoming = { attacker: (b.ambushHits ?? 2) - (shield(c, b, 'attacker') ? 1 : 0), defender: 0 };
        return takeHits(c, b, 'afterAmbush');
      case 'afterAmbush':
        // Its own step, because effects such as Field Hospitals resolve before this check.
        return c.goto(attackersRemain(c, b) ? 'beforeRoll' : 'end');
      case 'beforeRoll': // 4.3.2
        return askForBattleAction(c, b, 'beforeRoll') ? undefined : c.goto('strike');
      case 'strike': {
        const strike = first(c, attacker, (h, self) => h.hitsBeforeRoll?.(c, self, b) ?? undefined);
        if (!strike) return c.goto('roll');
        c.emit({ type: 'named', seat: attacker, name: strike.name });
        b.incoming = { attacker: 0, defender: strike.count - (shield(c, b, 'defender') ? 1 : 0) };
        return takeHits(c, b, 'afterStrike');
      }
      case 'afterStrike':
        return c.goto(isPresent(c, at, defender) ? 'roll' : 'end');
      case 'roll': // 4.3.3
        roll(c, b);
        return c.goto('afterRoll');
      case 'afterRoll': // 4.3.4
        return askForBattleAction(c, b, 'afterRoll') ? undefined : c.goto('count');
      case 'count': // 4.3.5
        countHits(c, b);
        return c.goto('hits');
      case 'hits': // 4.3.6
        return takeHits(c, b, b.banishes ? 'banish' : 'end');
      case 'banish': // 17.6.1.1
        return askWhereTo(c, b) ? undefined : c.goto('end');
      case 'end': {
        c.emit({ type: 'battleEnded', attacker, defender, at });
        const triggers = allSources(c).flatMap(({ hooks, self }) => hooks.onBattleEnd?.(c, self, b) ?? []);
        c.pop();
        return runTriggers(c, triggers, null);
      }
      default:
        throw new Error(`unknown battle step ${f.step}`);
    }
  },
  answer(c, f, d, o, param) {
    const b = data(f);
    switch (d.kind) {
      case 'battle.hits':
        b.chosen[d.seat === b.attacker ? 'attacker' : 'defender'] = param as Record<string, number>;
        return;
      case 'battle.flee':
        return flee(b, d.seat, o);
      case 'battle.banish':
        c.goto('end');
        return banish(c, b, o);
      case 'battle.toll':
        if (o.action === 'decline') return c.pop();
        b.paid = true;
        return spend(c, d.seat, subjectCard(o), suitsOf(c, b.at));
      case 'battle.effect':
        return answerBattleAction(c, b, d.seat, o, param);
      default:
        return answerAmbush(c, f, d.seat, o);
    }
  },
};

const tollFor = (c: Ctx, b: Battle) => factionOf(c, b.defender).hooks?.tollToBattle;
/** Law 22.2: for an attack on the Spring Uprising. Someone who is made to attack may turn out to have no such card. */
function askForToll(c: Ctx, b: Battle, name: string): boolean {
  const seat = decider(c.s, b.attacker);
  const fits = (card: CardId) => matchesClearing(c, card, b.at);
  const suits = suitsOf(c, b.at).join(' or ');
  const none = `You have no ${suits} or bird card, so there is no battle.`;
  return askForCard(c, {
    seat,
    kind: 'battle.toll',
    lawRef: '22.2',
    prompt: `Spend a ${suits} or bird card to battle the ${name}.`,
    action: 'toll',
    verb: 'Spend',
    to: { zone: 'discard' },
    fits,
    ...(handOf(c, seat).some(fits) ? {} : { decline: 'No battle', none }),
  });
}

/** Cards that aren't ambushes, but do as one for fewer hits: any that match, or the crafted card that allows it. */
function smallAmbushes(c: Ctx, b: Battle, seat: Seat): Option[] {
  return sourcesOf(c, seat).flatMap(({ hooks: { ambushesFor }, self: { card: own } }) => {
    if (!ambushesFor || !own) return [];
    const cards = handOf(c, seat).filter(
      (card) => matchesClearing(c, card, b.at) && !isAmbushAt(c, card, b.at),
    );
    const verb = (card: CardId) =>
      `Spend ${getCard(card).name} to deal ${ambushesFor === 1 ? '1 hit' : `${ambushesFor} hits`}`;
    return [own, ...cards].map((card) => ({
      id: `spring:${card}`,
      action: 'spring',
      label: verb(card),
      subject: { type: 'card', card },
      from: { at: card === own ? 'play' : 'hand', seat },
      to: { at: 'discard' },
      ...consequence(helperNote(c, seat, card, suitsOf(c, b.at))),
    }));
  });
}

function askForAmbush(c: Ctx, b: Battle, seat: Seat, foil: boolean): boolean {
  const more = foil ? [] : smallAmbushes(c, b, seat);
  return askForCard(c, {
    seat,
    kind: foil ? 'battle.foil' : 'battle.ambush',
    lawRef: foil ? '4.3.1.1' : '4.3.1',
    prompt: foil
      ? 'You were ambushed. Foil it with an ambush of your own?'
      : more.length > 0
        ? 'You are being attacked. Play an ambush card for 2 hits, or spend a card that matches for 1?'
        : 'You are being attacked. Play an ambush?',
    action: 'ambush',
    verb: 'Play',
    to: { zone: 'discard' },
    fits: (card) => isAmbushAt(c, card, b.at),
    more,
    decline: foil ? 'Take the hits' : 'No ambush',
    none:
      more.length > 0
        ? 'You have no ambush card that matches, only what deals 1 hit.'
        : `You have no ambush card matching this clearing's suit. ${ASKED_ANYWAY}`,
  });
}

function answerAmbush(c: Ctx, f: Frame, seat: Seat, o: Option) {
  const foil = f.step === 'foil';
  if (o.action === 'decline') {
    c.emit({ type: 'ambushDeclined', seat, foil });
    return c.goto(foil ? 'ambushHits' : 'beforeRoll');
  }
  const card = subjectCard(o);
  if (o.action === 'spring') {
    const b = data(f);
    const hits = first(c, seat, (h) => h.ambushesFor) ?? 0;
    b.ambushHits = hits;
    c.emit({ type: 'ambushPlayed', seat, card, foil, hits });
    spend(c, seat, card, suitsOf(c, b.at), { zone: o.from?.at === 'play' ? 'play' : 'hand', seat });
    return c.goto('foil');
  }
  c.emit({ type: 'ambushPlayed', seat, card, foil });
  const info = getCard(card);
  if (info.kind === 'ambush' && info.sinks && c.s.pond)
    c.emit({ type: 'cardMoved', card, from: { zone: 'hand', seat }, to: { zone: 'pond', bottom: true } });
  else discard(c, seat, card);
  useHelper(c, seat, card, suitsOf(c, data(f).at));
  c.goto(foil ? 'beforeRoll' : 'foil');
}

function roll(c: Ctx, b: Battle) {
  const dice: [number, number] = [c.random(4), c.random(4)];
  b.dice = dice;
  const [low, high] = [Math.min(...dice), Math.max(...dice)];
  const swappedBy = highRollTaker(c, b);
  b.sides.attacker.rolled = swappedBy ? low : high;
  b.sides.defender.rolled = swappedBy ? high : low;
  for (const side of SIDES) {
    const own = b.sides[side];
    own.capped = Math.min(own.rolled, maxRolled(c, b, side));
    const stopped = whatStopsRolled(c, b, side);
    if (stopped) own.stoppedBy = stopped;
    for (const { count, name } of certainHits(c, b, side)) addHits(b, b[side], count, name);
  }
  const defenseless = isDefenseless(c, b);
  if (defenseless) b.sides.attacker.extra += 1;
  const hits = ({ rolled, capped, stoppedBy, extra, from }: Battle['sides'][SideName]) => ({
    rolled,
    capped,
    ...(stoppedBy && { stoppedBy }),
    extra,
    ...(from && { from: [...from] }),
  });
  c.emit({
    type: 'diceRolled',
    attacker: b.attacker,
    defender: b.defender,
    dice,
    hits: { attacker: hits(b.sides.attacker), defender: hits(b.sides.defender) },
    ...(defenseless && { defenseless }),
    ...(swappedBy && { swappedBy }),
  });
}

/** Law 14.7.7: the first hit of the battle, if something ignores it. Returns what did. */
function shield(c: Ctx, b: Battle, side: SideName): string | undefined {
  const name = b.shielded?.includes(side) ? undefined : firstHitIgnored(c, b, side);
  if (!name) return undefined;
  b.shielded = [...(b.shielded ?? []), side];
  c.emit({ type: 'named', seat: b[side], name });
  return name;
}

function countHits(c: Ctx, b: Battle) {
  for (const side of SIDES) {
    const name = totalHits(b.sides[other(side)]) > 0 ? shield(c, b, side) : undefined;
    if (name) ignoreHits(b, b[side], 1, name);
  }
  const hits = { attacker: totalHits(b.sides.attacker), defender: totalHits(b.sides.defender) };
  b.incoming = { attacker: hits.defender, defender: hits.attacker };
  if (b.used.length === 0 && !b.shielded) return;
  const from = { attacker: [...(b.sides.attacker.from ?? [])], defender: [...(b.sides.defender.from ?? [])] };
  c.emit({ type: 'hitsCounted', attacker: b.attacker, defender: b.defender, hits, from });
}

/**
 * Law 4.3.6. Whoever has a choice makes it first, both sides at once. Then everything lands together, so a side
 * that is wiped out still deals its own hits.
 */
function takeHits(c: Ctx, b: Battle, next: string) {
  const taken: Record<SideName, Record<string, number>> = { attacker: {}, defender: {} };
  let asked = false;
  for (const side of SIDES) {
    const groups = absorbers(c, b, side);
    if (isAutomaton(c, b[side])) {
      taken[side] = assignAtRandom(c, groups, b.incoming[side]);
      continue;
    }
    const { fixed, choice } = assign(groups, b.incoming[side]);
    taken[side] = { ...fixed, ...b.chosen[side] };
    if (!choice || b.chosen[side]) continue;
    asked = true;
    const hits = choice.total === 1 ? 'hit' : `${choice.total} hits`;
    // Where warriors go first, only what is left over is a choice.
    const last = choice.total < b.incoming[side] ? 'last ' : '';
    c.ask({
      seat: b[side],
      kind: 'battle.hits',
      lawRef: '4.3.6',
      prompt: `Choose what takes the ${last}${hits}`,
      options: [
        {
          id: 'take',
          action: 'takeHits',
          label: `Take the ${choice.total === 1 ? 'hit' : 'hits'}`,
          param: choice,
        },
      ],
      unavailable: [],
    });
  }
  if (asked) return;

  const lost = SIDES.map((side) => ({ side, ...losses(c, b, side, taken[side]) }));
  // Law 17.6.1.1: whoever is banished moves, in the next step.
  const hit = lost.filter((l) => !b.banishes || l.side === 'attacker').flatMap((l) => l.pieces);

  if (divert(c, b, hit)) return;
  for (const { side, items } of lost) {
    for (const [key, n] of Object.entries(taken[side])) {
      b.sides[side].taken[key] = (b.sides[side].taken[key] ?? 0) + n;
    }
    if (items.length > 0) c.emit({ type: 'itemsChanged', seat: b[side], ids: items, damaged: true });
  }
  for (const side of SIDES)
    for (const { hooks, self } of sourcesOf(c, b[side])) hooks.takesHits?.(c, self, b.incoming[side]);
  b.incoming = { attacker: 0, defender: 0 };
  b.chosen = {};
  const { fled = [] } = b;
  const pieces = withoutFled(hit, fled);
  delete b.fled;
  c.goto(next);
  if (pieces.length > 0) removePieces(c, 'battle', pieces);
  for (const { seat, name, to, by } of fled) {
    const named = name === 'warrior' ? {} : { name };
    movePieces(c, {
      actor: by,
      from: inClearing(b.at),
      to: { at: 'forest', forest: to },
      pieces: [{ seat, kind: 'warrior', ...named, count: 1 }],
    });
  }
}

/** Hits that something turns into a move to a forest (Law 18.2.6, 18.5.1.4.4). Returns whether somebody was asked. */
function divert(c: Ctx, b: Battle, lost: RemovedGroup[]): boolean {
  for (;;) {
    const next = nextDiversion(c, b, withoutFled(lost, b.fled ?? []));
    if (!next) return false;
    const { by, lawRef, prompt, label, ways } = next;
    const [only, another] = ways;
    if (only && !another) {
      b.fled = [...(b.fled ?? []), { ...only, by }];
      continue;
    }
    c.ask({
      seat: by,
      kind: 'battle.flee',
      lawRef,
      prompt,
      options: ways.map(
        ({ seat, name, to }): Option => ({
          id: `flee:${seat}:${name}:${to}`,
          action: 'flee',
          label,
          subject:
            name === 'warrior' ? { type: 'warrior', seat } : { type: 'piece', seat, kind: 'warrior', name },
          from: inClearing(b.at),
          to: { at: 'forest', forest: to },
        }),
      ),
      unavailable: [],
    });
    return true;
  }
}
function nextDiversion(c: Ctx, b: Battle, lost: RemovedGroup[]) {
  for (const { hooks, self } of allSources(c)) {
    const found = hooks.divertsHits?.(c, self, b, lost);
    if (found && found.ways.length > 0) return { ...found, by: self.seat };
  }
  return null;
}
function flee(b: Battle, by: Seat, o: Option) {
  const { subject, to } = o;
  if ((subject?.type !== 'warrior' && subject?.type !== 'piece') || to?.at !== 'forest')
    throw new Error(`${o.id} is no way out`);
  const name = subject.type === 'piece' ? subject.name : 'warrior';
  b.fled = [...(b.fled ?? []), { seat: subject.seat, name, to: to.forest, by }];
}
/** What is still to be removed when these go into a forest instead. */
const withoutFled = (lost: RemovedGroup[], fled: Fled[]): RemovedGroup[] =>
  lost.flatMap((p) => {
    const count = p.count - fled.filter((x) => x.seat === p.seat && x.name === p.name).length;
    return count > 0 ? [{ ...p, count }] : [];
  });
