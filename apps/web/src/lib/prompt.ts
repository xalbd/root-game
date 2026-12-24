import { type Decision, namePlayers } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { isNextStep } from './choose.ts';
import { makeNames, type Names } from './names.ts';
import { factionsOf } from './seats.ts';

/** Nothing else can be done now than going on. */
export const isOnlyNextStep = (d: Decision) =>
  d.options.length === 1 && d.options.every((o) => isNextStep(d, o.action));

/** What is asked. Actions that can't be done are not worth naming. */
export const promptOf = (d: Decision, { seat }: Pick<Names, 'seat'>) =>
  isOnlyNextStep(d) ? `Nothing left to do here. ${d.options[0]?.label}.` : namePlayers(d.prompt, seat);

/** Whose words fit the choices: a hireling moves, even if the faction that decides for it marches. */
export const askedAs = ({ as, seat }: Pick<Decision, 'as' | 'seat'>, { faction }: Pick<Names, 'faction'>) =>
  faction(as ?? seat);

/** Names belong to the room, so the engine leaves a gap for them in labels such as "Make Bob attack". */
export function withNamedLabels<T extends Pick<RoomState, 'players' | 'view'>>(room: T): T {
  const { players, view } = room;
  if (!view?.decisions.some((d) => d.options.some((o) => o.label.includes('{player ')))) return room;
  const { seat } = makeNames(players, factionsOf(view), view);
  const decisions = view.decisions.map((d) => ({
    ...d,
    options: d.options.map((o) => ({ ...o, label: namePlayers(o.label, seat) })),
  }));
  return { ...room, view: { ...view, decisions } };
}
