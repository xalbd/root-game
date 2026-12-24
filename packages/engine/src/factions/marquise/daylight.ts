import { getCard } from '../../content/index.ts';
import type { Option, Unavailable } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { CardId, Json, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { cardOptions, consequence, helperNote, spend, subjectCard } from '../../rules/cards.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  handOf,
  inSupply,
  matchesClearing,
  matchesSuit,
  placesOf,
  suitsOf,
  warriorsAt,
} from '../../rules/queries.ts';
import { refusedMoves } from '../../rules/refusals.ts';
import { buildOptions, cannotBuild, refusedBuilds, takeBuild } from './build.ts';
import { chosenSpread, countPlaces, type Spread, spreadParam } from './spread.ts';

/** The frame's data. */
type Day = { actionsLeft: number; recruited: boolean; mayCraft: boolean };
const DAWN: Day = { actionsLeft: 3, recruited: false, mayCraft: true };
/** Everything that takes one of the turn's actions. */
const ACTIONS = ['battle', 'move', 'recruit', 'build', 'overwork'];

/** Law 6.5. */
export const daylight: FrameHandler = {
  enter(c, f) {
    if (f.step === 'start') return c.goto('act', DAWN);
    const { seat } = c.s.turn;
    const { actionsLeft, recruited, mayCraft } = f.data as Day;
    const craft = mayCraft ? craftOptions(c, seat) : { options: [], unavailable: [tooLateToCraft] };
    const parts = [
      actionsLeft > 0 ? turnActions(c, seat, recruited) : { options: [], unavailable: noneLeft },
      extraActions(c, seat),
      craft,
      sharedActions(c, seat),
    ];
    const act = actionsLeft > 0 ? `Choose an action (${actionsLeft} left).` : 'You have no actions left.';
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '6.5',
      prompt: craft.options.length > 0 ? `${act} Craft before your first action.` : act,
      options: [...parts.flatMap((p) => p.options), { id: 'end', action: 'end', label: 'End turn' }],
      unavailable: parts.flatMap((p) => p.unavailable),
      refused: actionsLeft > 0 ? [...refusedMoves(c, seat), ...refusedBuilds(c, seat)] : [],
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.pop();
    if (o.action === 'craft') return craftCard(c, seat, o);
    const day = f.data as Day;
    if (o.action === 'extraAction') {
      c.goto('act', { ...day, actionsLeft: day.actionsLeft + 1, mayCraft: false });
      c.emit({ type: 'named', seat, name: 'Extra action for a bird card' });
      return spend(c, seat, subjectCard(o), ['bird']);
    }
    c.goto('act', {
      actionsLeft: day.actionsLeft - 1,
      recruited: day.recruited || o.action === 'recruit',
      mayCraft: false,
    } satisfies Day);
    takeAction(c, seat, o, param);
  },
};

function takeAction(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  switch (o.action) {
    case 'battle':
      return takeBattle(c, seat, o);
    case 'move':
      c.push('marquise.march', 'second');
      return takeMove(c, seat, o, param);
    case 'recruit': {
      const { total, max } = recruits(c, seat);
      for (const [at, n] of Object.entries(chosenSpread(total, max, param))) {
        placePieces(c, seat, 'warrior', at, n);
      }
      return;
    }
    case 'build':
      return takeBuild(c, seat, o, param);
    case 'overwork':
      if (o.to?.at !== 'clearing') throw new Error(`${o.id} has no clearing`);
      c.emit({ type: 'named', seat, name: 'Overwork' });
      spend(c, seat, subjectCard(o), suitsOf(c, o.to.clearing));
      placePieces(c, seat, 'wood', o.to.clearing);
      return;
    default:
      throw new Error(`unknown action ${o.id}`);
  }
}

/** For everyone to see, or null outside the seat's own Daylight. */
export function turnSummary({ s }: Game, seat: Seat): { actionsLeft: number; recruited: boolean } | null {
  if (s.turn.seat !== seat || s.turn.phase !== 'daylight' || s.winners.length > 0) return null;
  // Effects at the start of Daylight come before the frame has begun.
  const day = s.stack.find((f) => f.kind === 'marquise.daylight' && f.step === 'act')?.data as
    | Day
    | undefined;
  const { actionsLeft, recruited } = day ?? DAWN;
  return { actionsLeft, recruited };
}

type Choices = { options: Option[]; unavailable: Unavailable[] };

const noneLeft: Unavailable[] = ACTIONS.map((action) => ({
  action,
  reason: 'You have used all your actions. Spend a bird card to take another.',
  lawRef: '6.5',
}));
const tooLateToCraft: Unavailable = {
  action: 'craft',
  reason: 'You can only craft before your first action, and before spending a bird card for more.',
  lawRef: '6.5',
};

function turnActions(g: Game, seat: Seat, recruited: boolean): Choices {
  const offer = (options: Option[], why: () => Unavailable): Choices =>
    options.length > 0 ? { options, unavailable: [] } : { options, unavailable: [why()] };
  const parts = [
    offer(battleOptions(g, seat), () => ({
      action: 'battle',
      reason: 'None of your warriors share a clearing with an enemy.',
      lawRef: '4.3',
    })),
    offer(marchOptions(g, seat), () => cannotMarch(g, seat)),
    recruitOptions(g, seat, recruited),
    offer(buildOptions(g, seat), () => cannotBuild(g, seat)),
    offer(overworkOptions(g, seat), () => cannotOverwork(g, seat)),
  ];
  return { options: parts.flatMap((p) => p.options), unavailable: parts.flatMap((p) => p.unavailable) };
}

/** Law 6.5.2. Choosing the first move starts the March. */
const marchOptions = (g: Game, seat: Seat): Option[] =>
  moveOptions(g, seat).map((o) => ({ ...o, label: 'March' }));

const cannotMarch = (g: Game, seat: Seat): Unavailable => ({
  action: 'move',
  reason: clearingsOf(g).some((at) => warriorsAt(g, at, seat) > 0)
    ? 'You must rule the clearing you leave or the one you enter.'
    : 'You have no warriors on the map.',
  lawRef: '4.2.1',
});

/** Law 6.5.3: one for every recruiter, or as many as there are (1.5.4). */
function recruits(g: Game, seat: Seat): { total: number; max: Spread } {
  const recruiters = placesOf(g, seat, 'recruiter').filter((at) => canPlace(g, seat, 'warrior', at));
  return { total: Math.min(recruiters.length, inSupply(g, seat, 'warrior')), max: countPlaces(recruiters) };
}

function recruitOptions(g: Game, seat: Seat, recruited: boolean): Choices {
  const no = (reason: string): Choices => ({
    options: [],
    unavailable: [{ action: 'recruit', reason, lawRef: '6.5.3' }],
  });
  if (recruited) return no('You can only recruit once per turn.');
  const { total, max } = recruits(g, seat);
  if (Object.keys(max).length === 0)
    return no(
      placesOf(g, seat, 'recruiter').length === 0
        ? 'You have no recruiters on the map.'
        : 'An enemy stops you from placing warriors at your recruiters.',
    );
  if (total === 0) return no('All your warriors are on the map.');
  const option: Option = {
    id: 'recruit',
    action: 'recruit',
    label: 'Recruit',
    subject: { type: 'warrior', seat },
    from: { at: 'supply', seat },
    ...spreadParam(total, max),
  };
  return { options: [option], unavailable: [] };
}

/** Law 6.5.5: one option for each sawmill clearing and card. */
function overworkOptions(g: Game, seat: Seat): Option[] {
  if (inSupply(g, seat, 'wood') === 0) return [];
  const open = placesOf(g, seat, 'sawmill').filter((at) => canPlace(g, seat, 'wood', at));
  return Object.keys(countPlaces(open)).flatMap((at) =>
    handOf(g, seat)
      .filter((card) => matchesClearing(g, card, at))
      .map((card) => ({
        id: `overwork:${at}:${card}`,
        action: 'overwork',
        label: `Overwork: ${getCard(card).name} for 1 wood`,
        subject: { type: 'card', card },
        from: { at: 'hand', seat },
        to: inClearing(at),
        ...consequence(helperNote(g, seat, card, suitsOf(g, at))),
      })),
  );
}

function cannotOverwork(g: Game, seat: Seat): Unavailable {
  const reason =
    placesOf(g, seat, 'sawmill').length === 0
      ? 'You have no sawmills on the map.'
      : inSupply(g, seat, 'wood') === 0
        ? 'All your wood is on the map.'
        : 'You have no card that matches the clearing of a sawmill.';
  return { action: 'overwork', reason, lawRef: '6.5.5' };
}

/** Law 6.5: a bird card for one more action, at any time between actions. Only birds will do (2.1.1.2). */
function extraActions(g: Game, seat: Seat): Choices {
  const isBird = (card: CardId) => matchesSuit(g, card, 'bird');
  const hand = { zone: 'hand', seat } as const;
  const options = cardOptions(handOf(g, seat).filter(isBird), 'extraAction', 'Spend', hand, {
    zone: 'discard',
  }).map((o) => ({
    ...o,
    label: `${o.label} for an extra action`,
    ...consequence(helperNote(g, seat, subjectCard(o), ['bird'])),
  }));
  const none = { action: 'extraAction', reason: 'You have no bird cards.', lawRef: '6.5' };
  return { options, unavailable: options.length > 0 ? [] : [none] };
}
