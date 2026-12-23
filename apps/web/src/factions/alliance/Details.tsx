import { type AllianceSummary, SYMPATHY_TRACK } from '@root/engine';
import type { ReactNode } from 'react';
import { count, join, suitName } from '../../lib/names.ts';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { SUITS } from './Strip.tsx';

export function AllianceDetails({ seat, places, clearing }: PanelProps) {
  const { sympathy, capacity, revolts, draw } = seat.summary as AllianceSummary;
  const at = (name: string) => places.filter((p) => p.name === name).map((p) => clearing(p.at));
  const tokens = at('sympathy');
  return (
    <>
      <Block title={`Supporters: ${seat.piles.supporters?.count ?? 0}`}>
        <p className="text-muted">
          Cards that pay for sympathy and revolts, by their suit. Only the Alliance can look at them.
        </p>
        <p>
          {capacity === null
            ? 'With a base on the map there is no limit.'
            : `Without a base they can hold ${capacity}. Any more are discarded.`}
        </p>
      </Block>
      <Block title={`Sympathy: ${sympathy.placed} of ${SYMPATHY_TRACK.cost.length} placed`}>
        <Track placed={sympathy.placed} />
        <p>{tokens.length > 0 ? `In ${join(tokens)}.` : 'None on the map, so the first can go anywhere.'}</p>
        <p className="text-muted">
          It spreads to clearings next to it, paid with supporters of the clearing’s suit. Where another
          player has 3 or more warriors it costs 1 more (martial law).
        </p>
        <p className="text-muted">
          Outrage: anyone who removes sympathy, or moves warriors into its clearing, must give the Alliance a
          card of that suit or a bird. Without one, they show their hand and the Alliance draws a card.
        </p>
      </Block>
      <Block title="Revolt">
        <p>
          {revolts.length > 0
            ? `Possible in ${join(revolts.map(clearing))}, for 2 supporters of its suit.`
            : 'Possible nowhere now. It takes a clearing with sympathy whose base is not on the map yet.'}
        </p>
        <p className="text-muted">
          It removes everything that others have there. Then the base is placed, with 1 warrior for each
          clearing of its suit that has sympathy, and 1 officer is gained.
        </p>
      </Block>
      <Block title="Bases">
        <ul className="grid gap-1">
          {SUITS.map((suit) => (
            <li key={suit} className="flex items-center gap-1.5">
              <PieceIcon faction="alliance" kind="building" name={`base-${suit}`} className="size-6" />
              {suitName(suit)}: <WithPlaces text={at(`base-${suit}`)[0] ?? 'not on the map'} />
            </li>
          ))}
        </ul>
        <p className="text-muted">
          Each means 1 more card every Evening. At a base they can recruit, and cards of its suit train
          officers. If it is removed, they lose half their officers and all supporters of its suit, birds
          included.
        </p>
      </Block>
      <Block title={`Officers: ${seat.boxed}`}>
        <p className="text-muted">
          Each allows one operation every Evening: move, battle, recruit a warrior, or turn a warrior into
          sympathy (organize).
        </p>
      </Block>
      <Block title="Every Evening">
        <p>Draws {count(draw, 'card')}, then discards down to 5.</p>
      </Block>
      <Block title="In battle">
        <p>When they are attacked, they deal the higher roll and the attacker the lower one.</p>
      </Block>
    </>
  );
}

/** What each token costs and scores, with those on the map crossed off. */
function Track({ placed }: { placed: number }) {
  const row = (name: string, values: number[], sign = '') => (
    <tr>
      <th scope="row" className="pr-1.5 text-left font-medium">
        {name}
      </th>
      {values.map((value, i) => (
        <td
          // biome-ignore lint/suspicious/noArrayIndexKey: places on a track
          key={i}
          className={`border py-0.5 text-center tabular-nums ${
            i < placed
              ? 'border-line text-muted line-through'
              : i === placed
                ? 'border-ink bg-ink font-bold text-panel'
                : 'border-line'
          }`}
        >
          {sign}
          {value}
        </td>
      ))}
    </tr>
  );
  return (
    <table className="w-full table-auto border-collapse text-xs">
      <caption className="sr-only">
        Each token in order, with the number of supporters it costs and the points it scores. {placed} are
        placed.
      </caption>
      <tbody>
        {row('Costs', SYMPATHY_TRACK.cost)}
        {row('Scores', SYMPATHY_TRACK.points, '+')}
      </tbody>
    </table>
  );
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-0.5">
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>
);
