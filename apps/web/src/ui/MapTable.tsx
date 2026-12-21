import type { PlayerView } from '@root/engine';
import type { Names } from '../lib/names.ts';

/** Everything the map shows, as text. */
export function MapTable({ view, names }: { view: PlayerView; names: Names }) {
  return (
    <div className="overflow-auto p-3 pb-1">
      <table className="w-full text-left text-sm">
        <caption className="pb-2 text-left font-semibold">Warriors in each clearing</caption>
        <thead>
          <tr className="border-b border-edge">
            <th scope="col" className="py-2 pr-2">
              Clearing
            </th>
            {view.seats.map(({ seat }) => (
              <th key={seat} scope="col" className="px-2 py-2">
                {names.seat(seat)}
              </th>
            ))}
            <th scope="col" className="py-2 pl-2">
              Ruled by
            </th>
          </tr>
        </thead>
        <tbody>
          {view.clearings.map((c) => (
            <tr key={c.id} className="border-b border-line">
              <th scope="row" className="py-2 pr-2 font-medium">
                {names.clearing(c.id)}
              </th>
              {view.seats.map(({ seat }) => (
                <td key={seat} className="px-2 py-2 tabular-nums">
                  {c.warriors[seat] ?? 0}
                </td>
              ))}
              <td className="py-2 pl-2">{c.ruler === null ? 'No one' : names.seat(c.ruler)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
