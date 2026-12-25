import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import { isHireling } from '../../core/hirelings.ts';
import type { Battle, Ctx, FrameHandler, Game, Hooks, Removal, Trigger } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { cardOptions, giveCard, subjectCard } from '../../rules/cards.ts';
import { seatOf } from '../../rules/hooks.ts';
import { inClearing } from '../../rules/pieces.ts';
import { handOf, isEnemy, isPresent, mayChange, piecesAt, placeName, rulerOf } from '../../rules/queries.ts';
import { hasEnclave, isPeaceful, MILITANT, militantOf, PEACEFUL, peacefulOf } from './board.ts';
import { enclave, oneIn, turnOver } from './enclaves.ts';

const FEARS = '16.2.5';
type Fears = { seat: Seat; by: Seat };

/** Peaceful enclaves that turn once this enemy has struck one. */
const afraid = (g: Game, { seat, by }: Fears): ClearingId[] =>
  peacefulOf(g, seat).filter((at) => isPresent(g, at, by) && mayChange(g, seat, at));
const trigger = (data: Fears): Trigger => ({
  because: data.seat,
  kind: 'diaspora.fears',
  step: 'turn',
  data,
  label: 'Fears Come to Pass',
});

/** Law 16.2.5, after a battle. The enclave there may be gone by now. */
export const fearsAfterBattle = (g: Game, seat: Seat, b: Battle): Trigger[] =>
  b.defender === seat &&
  isEnemy(g, seat, b.attacker) &&
  (isPeaceful(g, seat, b.at) || (b.sides.defender.taken[`${seat}:token:${PEACEFUL}`] ?? 0) > 0)
    ? [trigger({ seat, by: b.attacker })]
    : [];
/** The one card that says to ignore this rule. */
const isAssimilating = (g: Game) => g.s.stack.at(-1)?.kind === 'frogs.assimilationists';
/** Law 16.2.5, outside battle. */
export const fearsAfterRemoval = (g: Game, seat: Seat, { cause, pieces }: Removal): Trigger[] =>
  cause !== 'effect' || isAssimilating(g)
    ? []
    : [
        ...new Set(
          pieces
            .filter((p) => p.seat === seat && p.name === PEACEFUL && isEnemy(g, seat, p.by))
            .map((p) => p.by),
        ),
      ].map((by) => trigger({ seat, by }));

export const fears: FrameHandler = {
  enter(c, f) {
    const { seat, by } = f.data as Fears;
    const places = afraid(c, { seat, by });
    c.pop();
    if (places.length === 0) return;
    c.emit({ type: 'named', seat, name: 'Fears Come to Pass' });
    for (const at of places) turnOver(c, seat, at);
    oneIn(c, seat, places, FEARS);
  },
};

/** Law 16.2.5, before it is too late to do something else. */
export const foretells: NonNullable<Hooks['foretells']> = (g, { seat }, who, o) => {
  if (!isEnemy(g, seat, who)) return null;
  const attacked =
    o.battle && o.target === seat && o.to?.at === 'clearing'
      ? [o.to.clearing]
      : o.subject?.type === 'piece' && o.subject.name === PEACEFUL && o.target === seat && o.from
        ? o.from.at === 'clearing'
          ? [o.from.clearing]
          : []
        : clearedBy(g, o);
  if (!attacked.some((at) => isPeaceful(g, seat, at))) return null;
  const count = afraid(g, { seat, by: who }).length;
  const which =
    count === 1
      ? 'The Peaceful enclave there'
      : `Their ${count} Peaceful enclaves in clearings with your pieces`;
  return count === 0
    ? null
    : `${which} will turn Militant, with a new warrior${count === 1 ? '' : ' at each'}.`;
};
function clearedBy(g: Game, o: Option): ClearingId[] {
  if (o.action !== 'craft' || o.subject?.type !== 'card') return [];
  const info = getCard(o.subject.card);
  return (info.kind === 'effect' && g.rules.effects[info.effect]?.clears?.(g)) || [];
}

const TALKS = '16.2.6';
const KEY = 'diaspora.negotiations';
type Talks = { seat: Seat; by: Seat; at: ClearingId; ruler: Seat };

/** Law 16.2.6 and 16.4.2.2: a hireling that nobody controls is no player (22.3.1), and has no hand. */
export function playerRuling(g: Game, at: ClearingId): Seat | null {
  const ruler = rulerOf(g, at);
  return ruler !== null && isHireling(g.s, ruler) ? null : ruler;
}
/** Whom a seat has to give a card for this enclave, or null. */
function owed(g: Game, by: Seat, at: ClearingId): Seat | null {
  const ruler = playerRuling(g, at);
  return ruler === by ? null : ruler;
}
/** Law 16.2.6. */
export const forOthers: NonNullable<Hooks['forOthers']> = {
  options(g, { seat }, who) {
    const none = { options: [], unavailable: [] };
    if (!isEnemy(g, seat, who) || g.s.turn.used.includes(KEY)) return none;
    const places = militantOf(g, seat).filter((at) => isPresent(g, at, who) && mayChange(g, who, at));
    const hasCards = handOf(g, who).length > 0;
    const open = places.filter((at) => hasCards || owed(g, who, at) === null);
    if (places.length > 0 && open.length === 0)
      return {
        options: [],
        unavailable: [
          { action: 'negotiate', reason: 'You have no card to give to the ruler there.', lawRef: TALKS },
        ],
      };
    return {
      options: open.map(
        (at): Option => ({
          id: `negotiate:${at}`,
          action: 'negotiate',
          label: 'Negotiate: turn an enclave Peaceful',
          subject: enclave(seat, MILITANT),
          to: inClearing(at),
          ...(owed(g, who, at) !== null && {
            consequences: ['Whoever rules there gets a card of your choice from you.'],
          }),
        }),
      ),
      unavailable: [],
    };
  },
  take(c, { seat }, by, o) {
    if (o.action !== 'negotiate' || o.to?.at !== 'clearing') return false;
    const at = o.to.clearing;
    const ruler = owed(c, by, at);
    if (ruler === null) agree(c, seat, by, at);
    else c.push('diaspora.negotiate', 'ask', { seat, by, at, ruler } satisfies Talks);
    return true;
  },
};
function agree(c: Ctx, seat: Seat, by: Seat, at: ClearingId) {
  c.emit({ type: 'abilityUsed', seat: by, key: KEY, card: null });
  c.emit({ type: 'named', seat: by, name: 'Negotiations' });
  turnOver(c, seat, at, by);
}
export const negotiate: FrameHandler = {
  enter(c, f) {
    const { by, at, ruler } = f.data as Talks;
    c.ask({
      seat: by,
      kind: 'diaspora.negotiate',
      lawRef: TALKS,
      prompt: `Choose a card for the ruler of ${placeName(c, at)}. Then the enclave there turns Peaceful.`,
      options: [
        ...cardOptions(
          handOf(c, by),
          'give',
          'Give',
          { zone: 'hand', seat: by },
          { zone: 'hand', seat: ruler },
        ),
        { id: 'back', action: 'back', label: 'Do something else' },
      ],
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    const { seat, by, at, ruler } = f.data as Talks;
    c.pop();
    if (o.action === 'back') return;
    agree(c, seat, by, at);
    giveCard(c, by, subjectCard(o), { zone: 'hand', seat: ruler });
  },
};

/** Law 16.2.2.1.1: whoever has activated Frog Dominance defends the enclaves. */
export const addsDefenders: NonNullable<Hooks['addsDefenders']> = (g, { seat }, b) => {
  if (b.defender !== seat || !hasEnclave(g, seat, b.at)) return [];
  return [...g.s.seats.keys()].filter((x) => {
    const { victory } = seatOf(g, x);
    const has = victory.type === 'dominance' && victory.suit === 'frog';
    return has && x !== seat && x !== b.attacker && piecesAt(g, b.at, x).some((p) => p.kind === 'warrior');
  });
};
