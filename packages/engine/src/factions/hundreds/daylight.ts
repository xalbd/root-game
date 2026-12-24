import { getCard } from '../../content/index.ts';
import type { Option, Refused } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { Json, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { consequence, helperNote, spend } from '../../rules/cards.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  doesRule,
  handOf,
  inSupply,
  matchesClearing,
  suitsOf,
} from '../../rules/queries.ts';
import { because, cannotPlace, refusedMoves, refusedPlaces } from '../../rules/refusals.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { STRONGHOLD, type Track } from './board.ts';
import { hasMood, strengthOf, warlordAt } from './state.ts';
import { refusedAdvances, warlordBattles, warlordMoves } from './warlord.ts';

/** Which of the two steps it is, and how often they have acted in it. */
type Day = { index: number; used: number };
const DAWN: Day = { index: 0, used: 0 };

/** Law 14.5.2 and 14.5.3, the other way round if Grandiose (14.7.2). */
const stepsOf = (g: Game, seat: Seat): Track[] =>
  hasMood(g, seat, 'grandiose') ? ['prowess', 'command'] : ['command', 'prowess'];
/** An item gained on the way counts at once. */
const leftIn = (g: Game, seat: Seat, track: Track, { used }: Day): number =>
  Math.max(0, strengthOf(g, seat, track) - used);

/** For everyone to see, or null outside the seat's own Daylight. */
export function dayOf(g: Game, seat: Seat): { step: Track; left: number } | null {
  const { turn, stack, winners } = g.s;
  if (turn.seat !== seat || turn.phase !== 'daylight' || winners.length > 0) return null;
  const day = (stack.find((f) => f.kind === 'hundreds.daylight')?.data as Day | null | undefined) ?? DAWN;
  const step = stepsOf(g, seat)[day.index];
  return step ? { step, left: leftIn(g, seat, step, day) } : null;
}

export const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') return c.goto('act', DAWN);
    const day = f.data as Day;
    const step = stepsOf(c, seat)[day.index] as Track;
    const isLast = day.index === 1;
    const left = leftIn(c, seat, step, day);
    if (left === 0 && !isLast) return c.goto('act', { index: 1, used: 0 } satisfies Day);
    const isFresh = day.index === 0 && day.used === 0;
    const none: Choices = { options: [], unavailable: [] };
    const craft = isFresh ? craftOptions(c, seat) : none;
    const { options, unavailable: missing } = together([
      left === 0 ? none : step === 'command' ? commands(c, seat) : advances(c, seat),
      craft,
      sharedActions(c, seat),
    ]);
    // Anything else would tell the others about dominance cards.
    if (options.length === 0 && handOf(c, seat).length === 0)
      return isLast ? c.pop() : c.goto('act', { index: 1, used: 0 } satisfies Day);
    const what =
      step === 'command' ? 'Command: move, battle or build' : 'Advance your warlord: move, then battle';
    const prompt = left > 0 ? `${what}. ${left} left.` : 'You have no actions left.';
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: step === 'command' ? '14.5.2' : ADVANCE,
      prompt: craft.options.length > 0 ? `${prompt} Craft before your first action.` : prompt,
      options: [
        ...options,
        {
          id: 'end',
          action: 'end',
          label: isLast ? 'Go to Evening' : step === 'command' ? 'Go on to advance' : 'Go on to command',
        },
      ],
      unavailable: missing,
      refused: left === 0 ? [] : step === 'command' ? refusedCommands(c, seat) : refusedAdvances(c, seat),
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    const day = f.data as Day;
    if (o.action === 'craft') return craftCard(c, seat, o);
    if (o.action === 'end') return day.index === 1 ? c.pop() : c.goto('act', { index: 1, used: 0 });
    c.goto('act', { ...day, used: day.used + 1 } satisfies Day);
    act(c, seat, stepsOf(c, seat)[day.index] as Track, o, param);
  },
};

function act(c: Ctx, seat: Seat, step: Track, o: Option, param: Json | undefined) {
  if (o.action === 'build') return takeBuild(c, seat, o);
  if (o.action === 'battle') return takeBattle(c, seat, o);
  if (step === 'prowess') c.push('hundreds.advance', 'battle');
  takeMove(c, seat, o, param);
}

/** Law 14.5.2. */
const commands = (g: Game, seat: Seat): Choices =>
  together([
    orElse(moveOptions(g, seat), () => unavailable('move', 'None of your warriors can move.', '4.2.1')),
    orElse(battleOptions(g, seat), () =>
      unavailable('battle', 'None of your warriors share a clearing with an enemy.', '4.3'),
    ),
    buildOptions(g, seat),
  ]);
const refusedCommands = (g: Game, seat: Seat): Refused[] => [
  ...refusedMoves(g, seat),
  ...refusedBuilds(g, seat),
];

const ADVANCE = '14.5.3';
function advances(g: Game, seat: Seat): Choices {
  if (warlordAt(g, seat) === null) {
    const gone = 'Your warlord is not on the map. You anoint a new one in Birdsong.';
    return together([unavailable('move', gone, ADVANCE), unavailable('battle', gone, ADVANCE)]);
  }
  return together([
    orElse(warlordMoves(g, seat), () => unavailable('move', "Your warlord can't move.", '4.2.1')),
    orElse(warlordBattles(g, seat), () =>
      unavailable('battle', 'There is no enemy where your warlord is.', ADVANCE),
    ),
  ]);
}

const BUILD = '14.5.2.3';
function buildOptions(g: Game, seat: Seat): Choices {
  if (inSupply(g, seat, STRONGHOLD) === 0)
    return unavailable('build', 'All your strongholds are on the map.', BUILD);
  const sites = clearingsOf(g).filter((at) => doesRule(g, seat, at) && canPlace(g, seat, STRONGHOLD, at));
  if (sites.length === 0) return unavailable('build', 'No clearing you rule has an open slot.', BUILD);
  const options = sites.flatMap((at) =>
    handOf(g, seat)
      .filter((card) => matchesClearing(g, card, at))
      .map(
        (card): Option => ({
          id: `build:${at}:${card}`,
          action: 'build',
          label: `Build a stronghold for ${getCard(card).name}`,
          subject: { type: 'piece', seat, kind: 'building', name: STRONGHOLD },
          from: { at: 'supply', seat },
          to: inClearing(at),
          card,
          ...consequence(helperNote(g, seat, card, suitsOf(g, at))),
        }),
      ),
  );
  return orElse(options, () =>
    unavailable('build', 'You have no card that matches a clearing you rule with an open slot.', BUILD),
  );
}
const refusedBuilds = (g: Game, seat: Seat): Refused[] =>
  refusedPlaces(g, 'build', STRONGHOLD, (at) => {
    if (inSupply(g, seat, STRONGHOLD) === 0) return because('All your strongholds are on the map.', BUILD);
    if (!doesRule(g, seat, at)) return because('You must rule the clearing.', BUILD);
    const no = cannotPlace(g, seat, STRONGHOLD, at);
    if (no) return no;
    return handOf(g, seat).some((card) => matchesClearing(g, card, at))
      ? null
      : because('You have no card that matches the clearing.', BUILD);
  });
function takeBuild(c: Ctx, seat: Seat, o: Option) {
  if (o.to?.at !== 'clearing' || o.card === undefined) throw new Error(`${o.id} is not a building`);
  c.emit({ type: 'named', seat, name: 'Build' });
  spend(c, seat, o.card, suitsOf(c, o.to.clearing));
  placePieces(c, seat, STRONGHOLD, o.to.clearing);
}
