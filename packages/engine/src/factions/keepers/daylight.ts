import type { Option, Refused, Unavailable } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Json, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { clearingsOf, forestsAt, forestTokens, handOf, mapOf, warriorsAt } from '../../rules/queries.ts';
import { because, refusedMoves } from '../../rules/refusals.ts';
import { type Choices, together } from '../choices.ts';
import { RETINUE, type Slot } from './board.ts';
import { delveOptions, isRecoverable, mayDelve, recoverOptions, takeDelve, takeRecover } from './relics.ts';
import { allows, choicesOf, type Helper, helpersLeft, nameOf } from './retinue.ts';
import { relicsAt, say } from './state.ts';

/** The column it is, and whether they can still craft, which comes before it all (Law 15.5.1). */
type Day = { index: number; isFresh: boolean };
const DAWN: Day = { index: 0, isFresh: true };
const TITLES: Record<Slot, string> = {
  move: 'Move',
  delve: 'Battle, then delve,',
  recover: 'Move or recover',
};
const LAW: Record<Slot, string> = { move: '15.5.2.1', delve: '15.5.2.2', recover: '15.5.2.3' };

/** The column that acts now, for everyone to see. Null outside the seat's own Daylight. */
export function slotNow(g: Game, seat: Seat): Slot | null {
  const { turn, stack, winners } = g.s;
  if (turn.seat !== seat || turn.phase !== 'daylight' || winners.length > 0) return null;
  const day = (stack.find((f) => f.kind === 'keepers.daylight')?.data as Day | null | undefined) ?? DAWN;
  return RETINUE[day.index] ?? null;
}

/** Law 15.5. */
export const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') return c.goto('act', DAWN);
    const { index, isFresh } = f.data as Day;
    const slot = RETINUE[index] as Slot;
    const next = RETINUE[index + 1];
    const helpers = helpersLeft(c, seat, slot);
    const go = () => (next ? c.goto('act', { index: index + 1, isFresh } satisfies Day) : c.pop());
    if (helpers.length === 0 && next) return go();
    const own = ways(c, seat, slot, helpers);
    const craft: Choices = isFresh ? craftOptions(c, seat) : { options: [], unavailable: [] };
    const { options, unavailable } = together([own, craft, sharedActions(c, seat)]);
    // Anything else would tell the others about cards in hand.
    if (options.length === 0 && handOf(c, seat).length === 0) return go();
    const prompt =
      helpers.length > 0
        ? `${TITLES[slot]} once for each card in this column. ${helpers.length} left.`
        : 'Your Retinue has nothing left to do.';
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: LAW[slot],
      prompt: craft.options.length > 0 ? `${prompt} Craft before your first action.` : prompt,
      options: [
        ...options,
        {
          id: 'end',
          action: 'end',
          label: next
            ? `Go on to ${next === 'delve' ? 'battle and delve' : 'move or recover'}`
            : 'Go to Evening',
        },
      ],
      unavailable,
      refused: refusals(c, seat, slot, helpers),
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'craft') return craftCard(c, seat, o);
    const { index } = f.data as Day;
    if (o.action === 'end')
      return index + 1 < RETINUE.length ? c.goto('act', { index: index + 1, isFresh: false }) : c.pop();
    c.goto('act', { index, isFresh: false } satisfies Day);
    act(c, seat, RETINUE[index] as Slot, o, param);
  },
};

function act(c: Ctx, seat: Seat, slot: Slot, o: Option, param: Json | undefined) {
  const card = o.card ?? null;
  say(c, seat, { type: 'acted', turn: c.s.turn.number, slot, card });
  if (o.action === 'move') return takeMove(c, seat, o, param);
  if (o.action === 'delve') return takeDelve(c, seat, o, card);
  if (o.action === 'recover') return takeRecover(c, seat, o, card);
  if (o.action !== 'battle' || o.to?.at !== 'clearing') throw new Error(`${o.id} is not for the Retinue`);
  c.push('keepers.delve', 'ask', { at: o.to.clearing, card });
  takeBattle(c, seat, o);
}

const noteOf = (h: Helper) => `${nameOf(h)}, ${h.card ? h.suit : 'any clearing'}`;
const a = ({ suit }: Helper) => (suit === 'bird' ? 'any' : `a ${suit}`);
/** What each card in this column can do, and why the others can do nothing. */
function ways(g: Game, seat: Seat, slot: Slot, helpers: Helper[]): Choices {
  const options: Option[] = [];
  const missing: Unavailable[] = [];
  const add = (some: Helper[], find: (h: Helper) => Option[]): Helper[] =>
    some.flatMap((h) => {
      const found = find(h);
      options.push(
        ...found.map((o) => ({
          ...o,
          id: `act:${h.card ?? 'retainer'}:${o.id}`,
          ...(helpers.length > 1 && { note: noteOf(h) }),
          ...(h.card && { card: h.card }),
        })),
      );
      return found.length > 0 ? [h] : [];
    });
  const fitting = (h: Helper) => clearingsOf(g).filter((at) => allows(g, h, at));
  const moves = (h: Helper) => moveOptions(g, seat, (at) => allows(g, h, at));
  const working = [
    ...(slot === 'delve' ? [] : add(choicesOf(helpers, false), moves)),
    ...(slot === 'delve'
      ? add(choicesOf(helpers, true), (h) =>
          fitting(h).flatMap((at) => {
            const battles = battleOptions(g, seat, (x) => x === at);
            return battles.length > 0 ? battles : delveOptions(g, seat, at, h.card);
          }),
        )
      : []),
    ...(slot === 'recover'
      ? add(choicesOf(helpers, true), (h) => fitting(h).flatMap((at) => recoverOptions(g, seat, at, h.card)))
      : []),
  ];
  for (const h of choicesOf(helpers, false)) {
    if (working.some((x) => x.suit === h.suit)) continue;
    const has = clearingsOf(g).some((at) => allows(g, h, at) && warriorsAt(g, at, seat) > 0);
    missing.push({
      action: slot === 'delve' ? 'delve' : 'move',
      ...(helpers.length > 1 && { note: noteOf(h) }),
      reason: !has
        ? `You have no warriors in ${a(h)} clearing.`
        : slot === 'delve'
          ? `There is no enemy and no relic to delve in ${a(h)} clearing with your warriors.`
          : `Your warriors can't move out of ${a(h)} clearing.`,
      lawRef: LAW[slot],
    });
  }
  return { options, unavailable: missing };
}

/** Why the other clearings and relics won't do. */
function refusals(g: Game, seat: Seat, slot: Slot, helpers: Helper[]): Refused[] {
  if (helpers.length === 0) return [];
  const suits = [...new Set(helpers.map((h) => h.suit))].join(' or ');
  const mismatch = (at: ClearingId) =>
    helpers.some((h) => allows(g, h, at))
      ? null
      : because(`What is left in this column needs a ${suits} clearing.`, LAW[slot]);
  const names = (list: { name: string }[]) => [...new Set(list.map((x) => x.name))];
  if (slot !== 'delve') {
    const relics =
      slot === 'recover'
        ? clearingsOf(g).flatMap((at) =>
            names(
              relicsAt(g, seat, at).filter(({ name }) => !isRecoverable(g, seat, at, name) || mismatch(at)),
            ).map((piece) => ({
              action: 'recover',
              piece,
              from: at,
              ...(mismatch(at) ?? because('It needs a waystation of its own type there.', '15.5.2.3.1')),
            })),
          )
        : [];
    return [...refusedMoves(g, seat, mismatch), ...relics];
  }
  const all = names(mapOf(g).forests.flatMap(({ id }) => forestTokens(g, id)));
  return clearingsOf(g).flatMap((at) => {
    const why =
      mismatch(at) ??
      (battleOptions(g, seat, (x) => x === at).length > 0
        ? because('You must battle there first.', LAW.delve)
        : mayDelve(g, seat, at)
          ? null
          : because('You must rule the clearing and have a warrior there.', LAW.delve));
    const near = names(forestsAt(g, at).flatMap((forest) => forestTokens(g, forest)));
    return all
      .filter((piece) => why || !near.includes(piece))
      .map((piece) => ({
        action: 'delve',
        piece,
        at,
        ...(why ?? because('No such relic is in a forest next to it.', '15.5.2.2.1')),
      }));
  });
}
