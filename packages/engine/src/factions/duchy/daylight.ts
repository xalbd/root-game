import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { Json, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { placePieces } from '../../rules/pieces.ts';
import { inSupply } from '../../rules/queries.ts';
import { refusedMoves } from '../../rules/refusals.ts';
import { score } from '../../rules/score.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { BURROW, MINISTERS, type Minister } from './board.ts';
import { buildOptions, digOptions, refusedBuilds, refusedDigs, takeBuild, takeDig } from './construction.ts';
import { deedOptions, LAW, lordPoints, ministerOptions, takeDeposit, understudies } from './ministers.ts';
import { ownOf } from './state.ts';
import { swayOptions, takeSway } from './sway.ts';

/** `who` acts, and does what `as` does, which only differs for the Mayor. */
type Acting = { who: Minister; as: Minister };
type Day = {
  /** Of the assembly. */
  actionsLeft: number;
  /** Ministers who have acted. */
  worked: Minister[];
  acting: Acting | null;
};
const DAWN: Day = { actionsLeft: 2, worked: [], acting: null };

/** For everyone to see, or null outside the seat's own Daylight. */
export function dayOf({ s }: Game, seat: Seat): Pick<Day, 'actionsLeft' | 'worked'> | null {
  if (s.turn.seat !== seat || s.turn.phase !== 'daylight' || s.winners.length > 0) return null;
  const f = s.stack.find((x) => x.kind === 'duchy.daylight');
  const { actionsLeft, worked } = (f?.data as Day | null | undefined) ?? DAWN;
  return { actionsLeft: f?.step === 'assembly' || !f || f.step === 'start' ? actionsLeft : 0, worked };
}

/** Law 12.5: the assembly, then the ministers, then swaying one more. */
export const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const day = (f.data ?? DAWN) as Day;
    switch (f.step) {
      case 'start':
        return c.goto('assembly', DAWN);
      case 'assembly':
        if (day.actionsLeft === 0) return c.goto('parliament', day);
        return askAssembly(c, seat, day);
      case 'parliament':
        return askParliament(c, seat, day);
      case 'mayor':
        return askMayor(c, seat);
      case 'deed':
        return askDeed(c, seat, actingIn(day));
      case 'move':
      case 'battle':
        return askAgain(c, seat, f.step);
      case 'swayed':
        return askLast(c, seat);
      default:
        throw new Error(`unknown step ${f.step}`);
    }
  },
  answer(c, f, { seat }, o, param) {
    const day = f.data as Day;
    switch (f.step) {
      case 'mayor':
      case 'deed':
        if (o.action === 'back') return c.goto('parliament', { ...day, acting: null });
        return f.step === 'mayor'
          ? c.goto('deed', { ...day, acting: { who: 'mayor', as: ministerOf(o) } })
          : takeDeed(c, seat, day, o, param);
      case 'move':
      case 'battle':
        c.goto('parliament', { ...day, acting: null });
        return o.action === 'done' ? undefined : moveOrBattle(c, seat, o, param);
    }
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return f.step === 'assembly' ? c.goto('parliament', day) : c.pop();
    if (o.action === 'sway') {
      c.goto('swayed', day);
      return takeSway(c, seat, o, param);
    }
    if (o.action === 'minister') return callOn(c, seat, day, ministerOf(o));
    c.goto('assembly', { ...day, actionsLeft: day.actionsLeft - 1 });
    act(c, seat, o, param);
  },
};
const ministerOf = (o: Option) => o.id.replace('minister:', '') as Minister;
function actingIn({ acting }: Day): Acting {
  if (!acting) throw new Error('no minister acts');
  return acting;
}

/** Law 12.5.1. */
function askAssembly(c: Ctx, seat: Seat, { actionsLeft: n }: Day) {
  const parts = together([
    buildOptions(c, seat, 'assembly'),
    recruiting(c, seat),
    orElse(moveOptions(c, seat), () => unavailable('move', 'None of your warriors can move.', '4.2.1')),
    orElse(battleOptions(c, seat), () =>
      unavailable('battle', 'None of your warriors share a clearing with an enemy.', '4.3'),
    ),
    digOptions(c, seat),
    sharedActions(c, seat),
  ]);
  c.ask({
    seat,
    kind: 'turn.action',
    lawRef: '12.5.1',
    prompt: `Choose an action (${n} left), or go on to your ministers.`,
    options: [...parts.options, { id: 'end', action: 'end', label: 'Go on to your ministers' }],
    unavailable: parts.unavailable,
    refused: [...refusedMoves(c, seat), ...refusedBuilds(c, seat, 'assembly'), ...refusedDigs(c, seat)],
  });
}

/** Law 12.5.1.2. */
function recruiting(g: Game, seat: Seat): Choices {
  if (inSupply(g, seat, 'warrior') === 0)
    return unavailable('recruit', 'You have no warriors left in your supply.', '12.5.1.2');
  const option: Option = {
    id: 'recruit',
    action: 'recruit',
    label: 'Recruit a warrior',
    subject: { type: 'warrior', seat },
    from: { at: 'supply', seat },
    to: { at: 'clearing', clearing: BURROW },
  };
  return { options: [option], unavailable: [] };
}

function act(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  switch (o.action) {
    case 'build':
      return takeBuild(c, seat, o, 'assembly');
    case 'dig':
      return takeDig(c, seat, o, param);
    case 'recruit':
      placePieces(c, seat, 'warrior', BURROW);
      return;
    default:
      return moveOrBattle(c, seat, o, param);
  }
}
const moveOrBattle = (c: Ctx, seat: Seat, o: Option, param: Json | undefined) =>
  o.action === 'move' ? takeMove(c, seat, o, param) : takeBattle(c, seat, o);

/** Law 12.5.2 and 12.5.3 in one menu. Swaying a minister ends the parliament. */
function askParliament(c: Ctx, seat: Seat, { worked }: Day) {
  const ministers = ministerOptions(c, seat, ownOf(c, seat).swayed, worked);
  const sway = swayOptions(c, seat);
  const waiting = ministers.options.length > 0;
  const warned = sway.options.map((o) => ({
    ...o,
    ...(waiting && {
      consequences: [
        'Ministers who have not acted yet can no longer do so this turn.',
        ...(o.consequences ?? []),
      ],
    }),
  }));
  const shared = sharedActions(c, seat);
  c.ask({
    seat,
    kind: 'turn.action',
    lawRef: waiting ? '12.5.2' : '12.5.3',
    prompt: waiting
      ? 'Act with your ministers, once each. Then you may sway another one.'
      : 'Sway a minister, or go on.',
    options: [
      ...ministers.options,
      ...warned,
      ...shared.options,
      { id: 'end', action: 'end', label: 'Go to Evening' },
    ],
    unavailable: [...ministers.unavailable, ...sway.unavailable],
  });
}

const BACK: Option = { id: 'back', action: 'back', label: 'Do something else' };

function askMayor(c: Ctx, seat: Seat) {
  const { options, unavailable: missing } = ministerOptions(c, seat, understudies(c, seat), []);
  c.ask({
    seat,
    kind: 'duchy.mayor',
    lawRef: LAW.mayor,
    prompt: 'Choose whose action the Mayor takes.',
    options: [...options, BACK],
    unavailable: missing,
  });
}

/** Start with a minister. Nothing has happened until they do something, so that the player can still go back. */
function callOn(c: Ctx, seat: Seat, day: Day, minister: Minister) {
  const points = lordPoints(c, seat, minister);
  if (points > 0) {
    c.goto('parliament', { ...day, worked: [...day.worked, minister] });
    return score(c, [{ seat, points, reason: `the ${MINISTERS[minister].name}` }]);
  }
  c.goto(minister === 'mayor' ? 'mayor' : 'deed', { ...day, acting: { who: minister, as: minister } });
}

const PROMPTS: Partial<Record<Minister, string>> = {
  foremole: 'Foremole: reveal any card to build in a clearing you rule.',
  captain: 'Captain: choose a battle.',
  marshal: 'Marshal: choose a move.',
  brigadier: 'Brigadier: up to two moves, or up to two battles. Choose the first.',
  banker: 'Banker: spend cards of one suit to score a point for each.',
};
function askDeed(c: Ctx, seat: Seat, { who, as }: Acting) {
  c.ask({
    seat,
    kind: 'duchy.minister',
    lawRef: LAW[as],
    prompt: `${who === 'mayor' ? 'Mayor as ' : ''}${PROMPTS[as]}`,
    options: [...deedOptions(c, seat, as), BACK],
    unavailable: [],
    refused:
      as === 'foremole'
        ? refusedBuilds(c, seat, 'foremole')
        : as === 'marshal' || as === 'brigadier'
          ? refusedMoves(c, seat)
          : [],
  });
}

function takeDeed(c: Ctx, seat: Seat, day: Day, o: Option, param: Json | undefined) {
  const { who, as } = actingIn(day);
  const after: Day = { ...day, worked: [...day.worked, who], acting: null };
  const { name } = MINISTERS[as];
  c.emit({ type: 'named', seat, name: who === 'mayor' ? `Mayor as ${name}` : name });
  const again = as === 'brigadier' && (o.action === 'move' ? 'move' : 'battle');
  c.goto(again || 'parliament', again ? { ...after, acting: { who, as } } : after);
  if (o.action === 'build') return takeBuild(c, seat, o, 'foremole');
  if (o.action === 'bank') return takeDeposit(c, seat, o, param);
  moveOrBattle(c, seat, o, param);
}

/** Law 12.5.2.4: the second one, of the same kind as the first. */
function askAgain(c: Ctx, seat: Seat, what: 'move' | 'battle') {
  const options = what === 'move' ? moveOptions(c, seat) : battleOptions(c, seat);
  if (options.length === 0) {
    const f = c.s.stack.findLast((x) => x.kind === 'duchy.daylight');
    return c.goto('parliament', { ...(f?.data as Day), acting: null });
  }
  c.ask({
    seat,
    kind: 'duchy.again',
    lawRef: LAW.brigadier,
    prompt: what === 'move' ? 'Brigadier: take a second move?' : 'Brigadier: a second battle?',
    options: [...options, { id: 'done', action: 'done', label: `No second ${what}` }],
    unavailable: [],
    ...(what === 'move' && { refused: refusedMoves(c, seat) }),
  });
}

/** Even with nothing left to do, because skipping this would tell others about dominance cards. */
function askLast(c: Ctx, seat: Seat) {
  c.ask({
    seat,
    kind: 'turn.action',
    lawRef: '12.5.3',
    prompt: 'You have swayed a minister, who can act from your next turn on.',
    options: [...sharedActions(c, seat).options, { id: 'end', action: 'end', label: 'Go to Evening' }],
    unavailable: [],
  });
}
