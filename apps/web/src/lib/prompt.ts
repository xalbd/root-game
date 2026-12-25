import { type Decision, nameClearings, nameFactions, namePlayers } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { factionUi } from '../factions/index.ts';
import { isNextStep } from './choose.ts';
import { makeNames, type Names } from './names.ts';
import { factionsOf } from './seats.ts';

/** Nothing else can be done now than going on. */
export const isOnlyNextStep = (d: Decision) =>
  d.options.length === 1 && d.options.every((o) => isNextStep(d, o.action));

/** What is asked. Actions that can't be done are not worth naming. */
export const promptOf = (d: Decision, { seat, clearing }: Pick<Names, 'seat' | 'clearing'>) =>
  isOnlyNextStep(d)
    ? `Nothing left to do here. ${d.options[0]?.label}.`
    : nameClearings(namePlayers(d.prompt, seat), clearing);

/** Whose words fit the choices: a hireling moves, even if the faction that decides for it marches. */
export const askedAs = ({ as, seat }: Pick<Decision, 'as' | 'seat'>, { faction }: Pick<Names, 'faction'>) =>
  faction(as ?? seat);

/** Names are not the engine's business, so it leaves a gap for them in labels such as "Make Bob attack". */
export function withNamedLabels<T extends Pick<RoomState, 'players' | 'view'>>(room: T): T {
  const { players, view } = room;
  if (!view?.decisions.some((d) => d.options.some((o) => /\{(player|faction) /.test(o.label)))) return room;
  const { seat } = makeNames(players, factionsOf(view), view);
  const decisions = view.decisions.map((d) => ({
    ...d,
    options: d.options.map((o) => ({
      ...o,
      label: nameFactions(namePlayers(o.label, seat), (id) => factionUi(id).name),
    })),
  }));
  return { ...room, view: { ...view, decisions } };
}
