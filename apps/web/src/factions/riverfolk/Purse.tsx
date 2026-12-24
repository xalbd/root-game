import type { FactionId, Seat, SeatView } from '@root/engine';
import { stageOf, thingOf } from '../../lib/choose.ts';
import { gesture } from '../../lib/store.ts';
import { useAsked } from '../../ui/board/useAsked.ts';
import { ChosenMark } from '../../ui/icons.tsx';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import type { PanelProps } from '../types.ts';

export type Whose = Pick<PanelProps, 'seat' | 'others'>;

export const inBox = (seat: SeatView, box: string): [Seat, number][] =>
  Object.entries(seat.boxes?.[box] ?? {}).flatMap(([owner, n]) => (n > 0 ? [[Number(owner), n]] : []));
export const totalIn = (seat: SeatView, box: string): number =>
  inBox(seat, box).reduce((sum, [, n]) => sum + n, 0);

/** Whose warriors are in a box, and how many. While the player chooses among them, they are what is clicked. */
export function Purse({ seat, others, box, size = 'size-6' }: Whose & { box: string; size?: string }) {
  const { decision, draft } = useAsked();
  const stage = decision && box === 'funds' && decision.seat === seat.seat ? stageOf(decision, draft) : null;
  const factionOf = (owner: Seat): FactionId =>
    others.find((o) => o.seat === owner)?.faction ?? seat.faction;
  const nameOf = (owner: Seat) => others.find((o) => o.seat === owner)?.name;
  const held = inBox(seat, box);
  if (held.length === 0) return <span className="text-muted">None</span>;
  return (
    <ul className="flex flex-wrap items-center gap-x-1.5">
      {held.map(([owner, n]) => {
        const thing = thingOf({ type: 'warrior', seat: owner });
        const entry =
          stage?.at === 'spread' && decision?.kind !== 'battle.hits'
            ? stage.spread.find((s) => s.thing === thing)
            : undefined;
        const name = nameOf(owner);
        const whose = name ? `${n} of ${name}` : `${n} of the Riverfolk`;
        const icon = (
          <>
            <WoodenIcon faction={factionOf(owner)} className={size} />
            <strong aria-hidden="true" className="tabular-nums">
              {entry && entry.value > 0 ? `${entry.value}/${n}` : n}
            </strong>
            <span className="sr-only">{whose}</span>
          </>
        );
        return (
          <li key={owner} title={whose} className="inline-flex items-center">
            {entry ? (
              <button
                type="button"
                data-hit-piece={thing}
                aria-pressed={entry.value > 0}
                className={`board-piece inline-flex items-center px-0.5 ${entry.value > 0 ? 'board-piece-on' : 'board-piece-can'}`}
                onClick={() =>
                  gesture(
                    entry.value === entry.max
                      ? { type: 'add', key: entry.key, by: -1 }
                      : { type: 'thing', thing },
                  )
                }
              >
                {icon}
                {entry.value > 0 && <ChosenMark />}
                {entry.value > 0 && <span className="sr-only">, {entry.value} chosen</span>}
              </button>
            ) : (
              icon
            )}
          </li>
        );
      })}
    </ul>
  );
}
