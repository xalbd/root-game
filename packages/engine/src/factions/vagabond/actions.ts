import type { Option } from '../../core/decisions.ts';
import type { PieceGroup } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { removePieces } from '../../rules/pieces.ts';
import { at, enemiesOf, mayChange, removableAt, warriorsAt } from '../../rules/queries.ts';
import { changesForbidden } from '../../rules/refusals.ts';
import { score } from '../../rules/score.ts';
import type { TurnAction } from './action.ts';
import { damagedItems, readyItems } from './items.ts';
import { hereOf } from './state.ts';
import { extraBoots } from './travel.ts';

/** Law 9.5.1: a boot, besides the extra one that `takeMove` takes for a hostile clearing. */
export const move: TurnAction = {
  law: '9.5.1',
  pays: 'boot',
  anywhere: true,
  options: (g, seat) =>
    moveOptions(g, seat).filter(
      ({ to }) =>
        to?.at === 'clearing' && 1 + extraBoots(g, seat, to.clearing) <= readyItems(g, seat, 'boot').length,
    ),
  uses: (g, seat, { to }) => 1 + (to?.at === 'clearing' ? extraBoots(g, seat, to.clearing) : 0),
  otherwise: () => 'Every clearing next to you has hostile warriors, so you need two boots to move there.',
  take: takeMove,
};

export const battle: TurnAction = {
  law: '9.5.2',
  pays: 'sword',
  options: (g, seat) => battleOptions(g, seat),
  otherwise: () => 'No enemy has pieces in your clearing.',
  take: takeBattle,
};

/** Law 9.5.3. A ruin has a single item, because there is only one Vagabond (9.7.1). */
export const explore: TurnAction = {
  law: '9.5.3',
  pays: 'torch',
  options(g, seat) {
    const here = hereOf(g, seat);
    if (!at(g, here).ruin?.items.length || !mayChange(g, seat, here)) return [];
    return [
      {
        id: 'explore',
        action: 'explore',
        label: 'Explore the ruin',
        to: { at: 'clearing', clearing: here },
        points: 1,
      },
    ];
  },
  otherwise: (g, seat) =>
    at(g, hereOf(g, seat)).ruin
      ? changesForbidden(g, seat, hereOf(g, seat))
      : 'There is no ruin in your clearing.',
  take(c, seat) {
    const here = hereOf(c, seat);
    const [item] = at(c, here).ruin?.items ?? [];
    if (!item) throw new Error('nothing to find here');
    const from = { zone: 'ruin', clearing: here } as const;
    c.emit({ type: 'named', seat, name: 'Explore' });
    c.emit({ type: 'itemMoved', item: { ...item }, from, to: { zone: 'seat', seat } });
    if (at(c, here).ruin?.items.length === 0) c.emit({ type: 'ruinRemoved', at: here });
    score(c, [{ seat, points: 1, reason: 'exploring a ruin' }]);
  },
};

/** "fox base" or "sympathy token", but "wood". */
const struck = ({ kind, name }: { kind: string; name: string }) =>
  name.split('-').reverse().join(' ') + (kind === 'token' && name !== 'wood' ? ' token' : '');

/** Law 9.5.6: a warrior, or one of their other pieces if they have no warriors here. */
export const strike: TurnAction = {
  law: '9.5.6',
  pays: 'crossbow',
  options(g, seat) {
    const here = hereOf(g, seat);
    if (!mayChange(g, seat, here)) return [];
    return enemiesOf(g, seat).flatMap((target) => {
      const pieces = removableAt(g, here, target);
      const warriors = pieces.filter((p) => p.kind === 'warrior');
      // A warlord can't be struck, and shields the rest like any other (14.2.2).
      if (warriors.length === 0 && warriorsAt(g, here, target) > 0) return [];
      return (warriors.length > 0 ? warriors : pieces).map(
        (piece): Option => ({
          id: `strike:${target}:${piece.name}`,
          action: 'strike',
          label: `Remove 1 ${struck(piece)} of`,
          subject: subjectOf(piece),
          from: { at: 'clearing', clearing: here },
          to: { at: 'supply', seat: target },
          target,
        }),
      );
    });
  },
  otherwise: (g, seat) =>
    mayChange(g, seat, hereOf(g, seat))
      ? 'No enemy has pieces here that can be removed.'
      : changesForbidden(g, seat, hereOf(g, seat)),
  take(c, seat, o) {
    const here = hereOf(c, seat);
    const piece = removableAt(c, here, o.target ?? -1).find((p) => o.id === `strike:${p.seat}:${p.name}`);
    if (!piece) throw new Error(`${o.id} hits nothing`);
    c.emit({ type: 'named', seat, name: 'Strike' });
    removePieces(c, 'effect', [{ ...piece, count: 1, at: here, by: seat }]);
  },
};
const subjectOf = ({ seat, kind, name }: PieceGroup): Option['subject'] =>
  kind === 'warrior' ? { type: 'warrior', seat } : { type: 'piece', seat, kind, name };

/** Law 9.5.7. The item keeps its side. */
export const repair: TurnAction = {
  law: '9.5.7',
  pays: 'hammer',
  anywhere: true,
  options: (g, seat) =>
    damagedItems(g, seat).map(({ id, item, exhausted }) => ({
      id: `repair:${id}`,
      action: 'repair',
      label: `Repair the ${item}${exhausted ? ' (face down)' : ''}`,
      subject: { type: 'item', id, item },
    })),
  otherwise: () => 'You have no damaged items.',
  take(c, seat, o) {
    if (o.subject?.type !== 'item') throw new Error(`${o.id} is not an item`);
    c.emit({ type: 'itemsChanged', seat, ids: [o.subject.id], damaged: false });
  },
};
