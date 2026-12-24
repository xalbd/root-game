import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game, Hooks, Removal, Trigger } from '../../core/module.ts';
import type { CardId, ClearingId, ForestId, Seat } from '../../core/types.ts';
import { plainMoves } from '../../rules/actions.ts';
import { inClearing, movePieces, payPieces } from '../../rules/pieces.ts';
import {
  clearingsAround,
  clearingsOf,
  doesRule,
  forestsAt,
  forestTokens,
  isEnemy,
  mapOf,
  mayChange,
  partiesOf,
  suitsOf,
  warriorsAt,
} from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { isFerried } from '../../rules/terrain.ts';
import { type Relic, relicName, relicOf, SET_POINTS } from './board.ts';
import { dismiss, helperOf, nameOf } from './retinue.ts';
import { ownOf, relicsAt, say, setsOf, valuesLeft, waysAt } from './state.ts';

const token = (seat: Seat, name: string) => ({ type: 'piece', seat, kind: 'token', name }) as const;
const parse = (name: string) => {
  const relic = relicOf(name);
  if (!relic) throw new Error(`${name} is no relic`);
  return relic;
};
const known = (name: string): { relic: Relic; value: number } => {
  const { relic, value } = parse(name);
  if (value === null) throw new Error(`nobody knows what ${name} is worth`);
  return { relic, value };
};

/* Delving, Law 15.5.2.2 */

const ruledAround = (g: Game, seat: Seat, forest: ForestId): number =>
  clearingsAround(g, forest).filter((at) => doesRule(g, seat, at)).length;

/** What becomes of the card, before anyone knows for sure. */
function riskOf(ruled: number, values: number[], card: string): string | null {
  const [least, most] = [Math.min(...values), Math.max(...values)];
  const rule = `You rule ${ruled} of the clearings around that forest`;
  if (ruled >= most) return null;
  return ruled < least
    ? `${rule}, fewer than the relic is worth, so ${card} is discarded.`
    : `${rule}. If the relic is worth more, ${card} is discarded.`;
}

/** Law 15.5.2.2: they rule the clearing and have a warrior in it. */
export const mayDelve = (g: Game, seat: Seat, at: ClearingId): boolean =>
  doesRule(g, seat, at) && warriorsAt(g, at, seat) > 0;
export function delveOptions(g: Game, seat: Seat, at: ClearingId, card: CardId | null): Option[] {
  if (!mayDelve(g, seat, at)) return [];
  return forestsAt(g, at).flatMap((forest) =>
    [
      ...new Set(
        forestTokens(g, forest)
          .filter((t) => t.seat === seat)
          .map((t) => t.name),
      ),
    ].map((name): Option => {
      const { relic, value } = parse(name);
      const values = value === null ? valuesLeft(ownOf(g, seat), relic) : [value];
      const risk = riskOf(ruledAround(g, seat, forest), values, nameOf(helperOf(card)));
      return {
        id: `delve:${at}:${forest}:${name}`,
        action: 'delve',
        label: 'Delve this relic',
        subject: token(seat, name),
        from: { at: 'forest', forest },
        to: inClearing(at),
        ...(risk && { consequences: [risk] }),
      };
    }),
  );
}
export function takeDelve(c: Ctx, seat: Seat, o: Option, card: CardId | null) {
  if (o.subject?.type !== 'piece' || o.from?.at !== 'forest' || o.to?.at !== 'clearing')
    throw new Error(`${o.id} is no relic`);
  const { forest } = o.from;
  c.emit({ type: 'named', seat, name: 'Delve' });
  const { relic, value: shown } = parse(o.subject.name);
  let value = shown;
  if (value === null) {
    const left = valuesLeft(ownOf(c, seat), relic);
    value = left[c.random(left.length)] as number;
    say(c, seat, { type: 'found', relic, value });
    c.emit({ type: 'tokenTurned', seat, at: o.from, from: relic, to: relicName(relic, value) });
  }
  movePieces(c, {
    actor: seat,
    from: o.from,
    to: o.to,
    pieces: [{ seat, kind: 'token', name: relicName(relic, value), count: 1 }],
  });
  if (ruledAround(c, seat, forest) < value) dismiss(c, seat, 'delve', card);
}

type Dig = { at: ClearingId; card: CardId | null };
/** Once the battle there is over. */
export const delve: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { at, card } = f.data as Dig;
    const options = f.step === 'done' ? [] : delveOptions(c, seat, at, card);
    if (options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'keepers.delve',
      lawRef: '15.5.2.2',
      prompt: 'You rule the clearing after the battle. Choose a relic to delve from a forest next to it.',
      options: [...options, { id: 'stop', action: 'stop', label: 'Delve nothing' }],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    c.goto('done');
    if (o.action === 'delve') takeDelve(c, seat, o, (f.data as Dig).card);
  },
};

/* Recovering, Law 15.5.2.3 */

const ruledLike = (g: Game, seat: Seat, at: ClearingId): number =>
  clearingsOf(g).filter(
    (x) => doesRule(g, seat, x) && suitsOf(g, x).some((suit) => suitsOf(g, at).includes(suit)),
  ).length;
/** Points for the relic and for a column that it fills. */
function worth(g: Game, seat: Seat, name: string) {
  const { relic, value } = known(name);
  const { recovered } = ownOf(g, seat);
  const before = setsOf({ recovered });
  const after = setsOf({ recovered: { ...recovered, [relic]: [...recovered[relic], value] } });
  return { relic, value, bonus: after > before ? SET_POINTS : 0 };
}

/** Law 15.5.2.3.1: there is a waystation of its type with it. */
export const isRecoverable = (g: Game, seat: Seat, at: ClearingId, name: string): boolean =>
  waysAt(g, seat, at).includes(parse(name).relic);
export function recoverOptions(g: Game, seat: Seat, at: ClearingId, card: CardId | null): Option[] {
  if (!mayChange(g, seat, at)) return []; // 17.2.3
  return relicsAt(g, seat, at)
    .filter(({ name }) => isRecoverable(g, seat, at, name))
    .map(({ name }): Option => {
      const { value, bonus } = worth(g, seat, name);
      const ruled = ruledLike(g, seat, at);
      const suits = suitsOf(g, at).join(' or ');
      return {
        id: `recover:${at}:${name}`,
        action: 'recover',
        label: bonus > 0 ? 'Recover this relic and complete a set' : 'Recover this relic',
        subject: token(seat, name),
        from: inClearing(at),
        to: { at: 'box', seat, box: 'relics' },
        points: value + bonus,
        ...(ruled < value && {
          consequences: [
            `You rule ${ruled} ${suits} ${ruled === 1 ? 'clearing' : 'clearings'}, fewer than the relic is worth, so ${nameOf(helperOf(card))} is discarded and you stop here.`,
          ],
        }),
      };
    });
}
export function takeRecover(c: Ctx, seat: Seat, o: Option, card: CardId | null) {
  if (o.subject?.type !== 'piece' || o.from?.at !== 'clearing') throw new Error(`${o.id} is no relic`);
  const at = o.from.clearing;
  const { name } = o.subject;
  const { relic, value, bonus } = worth(c, seat, name);
  c.emit({ type: 'named', seat, name: 'Recover' });
  payPieces(c, [{ seat, kind: 'token', name, count: 1, at }]);
  say(c, seat, { type: 'recovered', relic, value, at });
  score(c, [
    { seat, points: value, reason: 'recovering a relic' },
    { seat, points: bonus, reason: 'completing a set of relics' },
  ]);
  if (ruledLike(c, seat, at) < value) dismiss(c, seat, 'recover', card);
  else c.push('keepers.recover', 'ask', { at, card } satisfies Dig);
}
export const recover: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { at, card } = f.data as Dig;
    const options = recoverOptions(c, seat, at, card);
    if (options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'keepers.recover',
      lawRef: '15.5.2.3.3',
      prompt: 'Recover another relic there?',
      options: [...options, { id: 'stop', action: 'stop', label: 'No more relics' }],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    c.pop();
    if (o.action === 'recover') takeRecover(c, seat, o, (f.data as Dig).card);
  },
};

/* Relics that go along, Law 15.2.4 */

type Carry = { seat: Seat; from: ClearingId; to: ClearingId; count: number; ferry?: true };
export const ownMoves: NonNullable<Hooks['ownMoves']> = {
  options: (g, { seat }, from) => plainMoves(g, seat, from),
  take(c, { seat }, o, param) {
    if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing') throw new Error(`${o.id} is not a move`);
    const move: Carry = {
      seat,
      from: o.from.clearing,
      to: o.to.clearing,
      count: Number(param),
      ...isFerried(o),
    };
    if (relicsAt(c, seat, move.from).length === 0) return go(c, move, {});
    c.push('keepers.carry', 'ask', move);
  },
};
export const carry: FrameHandler = {
  enter(c, f) {
    const { seat, from, to, count } = f.data as Carry;
    const relics = relicsAt(c, seat, from);
    const all = relics.reduce((n, r) => n + r.count, 0);
    c.ask({
      seat,
      kind: 'keepers.carry',
      lawRef: '15.2.4',
      prompt:
        count === 1
          ? 'Your warrior can take a relic along.'
          : 'Each of these warriors can take a relic along. Choose which ones go with them.',
      options: [
        {
          id: 'carry',
          action: 'carry',
          label: 'Take relics along',
          from: inClearing(from),
          to: inClearing(to),
          param: {
            type: 'allocate',
            min: 1,
            total: Math.min(count, all),
            max: Object.fromEntries(relics.map((r) => [r.name, r.count])),
            keys: Object.fromEntries(relics.map((r) => [r.name, token(seat, r.name)])),
          },
        },
        { id: 'leave', action: 'decline', label: 'Leave the relics here' },
      ],
      unavailable: [],
    });
  },
  answer(c, f, _d, o, param) {
    c.pop();
    go(c, f.data as Carry, o.action === 'carry' ? (param as Record<string, number>) : {});
  },
};
const go = (c: Ctx, { seat, from, to, count, ferry }: Carry, relics: Record<string, number>) =>
  movePieces(c, {
    actor: seat,
    from: inClearing(from),
    to: inClearing(to),
    pieces: [
      { seat, kind: 'warrior', count },
      ...Object.entries(relics).map(([name, n]) => ({ seat, kind: 'token' as const, name, count: n })),
    ],
    ...(ferry && { ferry }),
  });

/* Prized Trophies, Law 15.2.5 */

const trophiesOf = (g: Game, seat: Seat, by: Seat, { pieces }: Removal) =>
  isEnemy(g, seat, by) ? pieces.filter((p) => p.seat === seat && p.by === by && relicOf(p.name)) : [];
/** One more point for each relic, to whoever removed it. */
export const trophyPoints = (g: Game, seat: Seat, by: Seat, removal: Removal) => ({
  points: trophiesOf(g, seat, by, removal).reduce((n, p) => n + p.count, 0),
  reason: 'Prized Trophies',
});

const ONE: Record<Relic, string> = { figure: 'the figure', tablet: 'the tablet', jewelry: 'the jewelry' };
function inWords(name: string): string {
  const { relic, value } = parse(name);
  return value === null ? ONE[relic] : `${ONE[relic]} worth ${value}`;
}
type Trophies = { by: Seat; owner: Seat; names: string[] };
export const trophyTriggers = (g: Game, seat: Seat, removal: Removal): Trigger[] =>
  partiesOf(g).flatMap((by) => {
    const names = trophiesOf(g, seat, by, removal).flatMap((p) =>
      Array.from({ length: p.count }, () => p.name),
    );
    if (names.length === 0) return [];
    return [
      {
        because: seat,
        kind: 'keepers.trophy',
        step: 'ask',
        data: { by, owner: seat, names } satisfies Trophies,
        label: 'The relics go back into forests',
      },
    ];
  });
export const trophy: FrameHandler = {
  enter(c, f) {
    const { by, owner, names } = f.data as Trophies;
    const [name] = names;
    if (!name) return c.pop();
    c.ask({
      seat: by,
      kind: 'keepers.trophy',
      lawRef: '15.2.5',
      prompt: `Choose a forest for ${inWords(name)}${names.length === 1 ? '.' : `, the next of ${names.length} relics.`}`,
      options: mapOf(c).forests.map(({ id }) => ({
        id: `trophy:${id}`,
        action: 'placeRelic',
        label: 'Place the relic',
        subject: token(owner, name),
        from: { at: 'supply', seat: owner },
        to: { at: 'forest', forest: id },
      })),
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    const { names, ...rest } = f.data as Trophies;
    const [name, ...left] = names;
    if (o.to?.at !== 'forest' || !name) throw new Error(`${o.id} is no forest`);
    c.goto('ask', { ...rest, names: left } satisfies Trophies);
    c.emit({ type: 'forestsFilled', seat: rest.owner, tokens: [{ name, forest: o.to.forest }] });
  },
};
