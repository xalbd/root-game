import {
  type BanditsSummary,
  type FactionId,
  getHireling,
  type HirelingId,
  type HirelingInfo,
  type HirelingView,
  type PlayerView,
  type Seat,
} from '@root/engine';
import { hirelingUis } from '../hirelings/index.ts';
import { count, type Names } from './names.ts';

/** How the engine names what a hireling does: `own` in rules/abilities.ts. A card can do more than one thing. */
const USE = /^use:([a-z]+)\.\d+$/;
export const isUseOf = (action: string, id: HirelingId): boolean => USE.exec(action)?.[1] === id;
export function usedHireling(action: string): HirelingInfo | null {
  const id = USE.exec(action)?.[1];
  return id === undefined ? null : getHireling(id);
}

/** Whether they are there for whoever looks at the table. */
export const isMine = (view: PlayerView, action: string): boolean =>
  view.you !== null &&
  (view.hirelings?.some((h) => h.controller === view.you && isUseOf(action, h.id)) ?? false);

/** Whether the same card can do something else as well right now. Then each has a button. */
export const isOneOfSeveral = (view: PlayerView, action: string): boolean => {
  const id = USE.exec(action)?.[1];
  return view.decisions.some((d) =>
    d.options.some((o) => o.action !== action && id !== undefined && USE.exec(o.action)?.[1] === id),
  );
};

/** Whether this is the look of a hireling and not of a faction. */
export const isHireling = (id: FactionId): boolean => hirelingUis.has(id);

/** The one that acts now, whoever decides for it (Law 22.2). */
export const actingHireling = ({ waitingOn, hirelings = [] }: PlayerView): HirelingView | undefined =>
  hirelings.find((h) => waitingOn.some((w) => w.as === h.seat));

export const controlText = ({ controller, left }: Pick<HirelingView, 'controller' | 'left'>, names: Names) =>
  controller === null
    ? 'Nobody has hired them yet.'
    : `They work for ${names.seat(controller)}, for ${count(left, 'more turn')}.`;

/** Law 22.1.1: between passing a marker and the end of the turn. */
export function hiresText(seat: Seat, { hiring, you }: PlayerView, names: Names): string {
  const n = hiring?.earned[seat] ?? 0;
  const whom = n === 1 ? 'a hireling' : `${n} hirelings`;
  return seat === you
    ? `You will hire ${whom} at the end of your turn.`
    : `${names.seat(seat)} will hire ${whom} at the end of their turn.`;
}

type Path = [string, string];
export const endsOf = (path: string) => path.split('-') as Path;
/** Where the Highway Bandits lie in wait. Every hireling that is on paths says so in its summary. */
export const banditsIn = ({ hirelings = [] }: PlayerView): { seat: Seat; id: HirelingId; path: string }[] =>
  hirelings.flatMap(({ seat, id, summary }) => {
    const { paths = [] } = (summary ?? {}) as Partial<BanditsSummary>;
    return paths.map((path) => ({ seat, id, path }));
  });
export const watchedPaths = (view: PlayerView): Path[] => banditsIn(view).map((x) => endsOf(x.path));
