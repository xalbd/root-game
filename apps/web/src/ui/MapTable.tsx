import { type ClearingId, getLandmark, type MapInfo, type PieceView, type PlayerView } from '@root/engine';
import type { ReactNode } from 'react';
import { clearingNumber, type Names, upper, warriors } from '../lib/names.ts';
import { seatsOf } from '../lib/seats.ts';
import { campsIn, championsIn, pawnsAt } from './boardGeometry.ts';
import { campText } from './Camps.tsx';
import { grouped, isScorchedIn, piecesOf, slotText } from './Clearing.tsx';

const numeric = new Intl.Collator('en', { numeric: true });
/** The numbers of the clearings at the other end, for a list of paths or rivers. */
function leadingFrom(links: [ClearingId, ClearingId][], id: ClearingId): string {
  const ends = links.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
  return ends.map(clearingNumber).sort(numeric.compare).join(', ') || 'none';
}

/** Everything the map shows, as text. */
export function MapTable({ map, view, names }: { map: MapInfo; view: PlayerView; names: Names }) {
  // In the Marsh they lead to a flooded clearing, which is none any more.
  const closed = map.bends ? [] : (map.closed ?? []);
  const landmarks = map.landmarks ?? [];
  return (
    <div className="grid gap-6 p-3 pt-1">
      <TextTable
        caption="Pieces in each clearing"
        columns={['Clearing', ...seatsOf(view).map((seat) => names.seat(seat)), 'Ruled by']}
        rows={view.clearings
          .map((c) => [
            names.clearing(c.id),
            ...seatsOf(view).map((seat) => {
              const pawn = pawnsAt(view, c.id).includes(seat) ? ['pawn'] : [];
              return (
                [
                  ...piecesOf(c, seat, names, championsIn(view, seat, { at: 'clearing', clearing: c.id })),
                  ...pawn,
                ].join(', ') || '–'
              );
            }),
            c.ruler === null ? 'No one' : names.seat(c.ruler),
          ])
          .concat(
            (view.ownClearings ?? []).map((c) => [
              upper(names.clearing(c.id)),
              ...seatsOf(view).map((seat) =>
                seat === c.seat && c.warriors > 0 ? warriors(c.warriors) : '–',
              ),
              names.seat(c.seat),
            ]),
          )}
      />
      <TextTable
        caption="What is where"
        columns={[
          'Clearing',
          'Building slots',
          'Paths to',
          ...(closed.length > 0 ? ['Closed paths to'] : []),
          map.coast ? 'Over the lake to' : 'River to',
          ...(landmarks.length > 0 ? ['Landmark'] : []),
        ]}
        rows={view.clearings.map((c) => [
          names.clearing(c.id),
          slotText(c).replace(/ building slots?/, '') + (isScorchedIn(view, c.id) ? ', burned down' : ''),
          leadingFrom(map.paths, c.id),
          ...(closed.length > 0 ? [leadingFrom(closed, c.id)] : []),
          leadingFrom(map.rivers, c.id),
          ...(landmarks.length > 0
            ? [
                landmarks
                  .filter(({ at }) => at === c.id)
                  .map(({ id }) => getLandmark(id).name)
                  .join(', ') || '–',
              ]
            : []),
        ])}
      />
      <TextTable
        caption="Forests"
        columns={['Forest', 'Between clearings', 'Pieces']}
        rows={map.forests.map((f) => [
          f.id,
          f.clearings.map(clearingNumber).join(', '),
          [
            ...view.seats
              .filter(({ seat }) => {
                const at = view.pawns[seat];
                return at?.at === 'forest' && at.forest === f.id;
              })
              .map(({ seat }) => `${names.seat(seat)}'s pawn`),
            ...campsIn(view, f.id).map((camp) => `${names.seat(camp.seat)}: ${campText(view, names, camp)}`),
            ...tokensIn(view.forests?.[f.id] ?? [], names),
          ].join(', ') || '–',
        ])}
      />
    </div>
  );
}

const tokensIn = (tokens: PieceView[], names: Names): string[] =>
  grouped(tokens).map((t) => names.pieces({ ...t, kind: 'token' }));

/** The first column names the row. */
function TextTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: ReactNode[][] }) {
  return (
    <table className="w-full text-left text-sm">
      <caption className="pb-1 text-left font-semibold">{caption}</caption>
      <thead>
        <tr className="border-b border-edge">
          {columns.map((name, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: columns never move
            <th key={i} scope="col" className="py-2 pr-3">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, ...cells]) => (
          <tr key={String(name)} className="border-b border-line align-top">
            <th scope="row" className="py-2 pr-3 font-medium">
              {name}
            </th>
            {cells.map((cell, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: columns never move
              <td key={i} className="py-2 pr-3 tabular-nums">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
