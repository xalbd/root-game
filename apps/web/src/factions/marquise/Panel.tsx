import type { MarquiseSummary } from '@root/engine';
import type { ReactNode } from 'react';
import { Fact, Facts, SupplyFact } from '../../ui/Facts.tsx';
import { SupplyPiece } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';

const BUILDINGS = ['sawmill', 'workshop', 'recruiter'] as const;
type Building = (typeof BUILDINGS)[number];
const NAMES: Record<Building, string> = {
  sawmill: 'Sawmills',
  workshop: 'Workshops',
  recruiter: 'Recruiters',
};
const DOES: Record<Building, string> = {
  sawmill: 'Each makes 1 wood in Birdsong.',
  workshop: 'Each gives 1 crafting power of its clearing’s suit.',
  recruiter: 'Each gets 1 warrior when you recruit. More of them also mean more cards.',
};

export function MarquiseStrip({ seat, places }: PanelProps) {
  const { tracks, turn } = seat.summary as MarquiseSummary;
  const keep = places.find((p) => p.name === 'keep')?.at;
  const wood = places.filter((p) => p.name === 'wood').length;
  return (
    <div className="grid gap-1">
      <table className="w-full text-xs">
        <caption className="sr-only">Buildings</caption>
        <tbody>
          {BUILDINGS.map((name) => {
            const { built, cost, points } = tracks[name];
            const total = built + (seat.supply[name] ?? 0);
            return (
              <tr key={name}>
                <th scope="row" className="w-24 py-px text-left lg:py-0 font-medium">
                  <span className="flex items-center gap-1.5">
                    <SupplyPiece seat={seat.seat} faction="marquise" kind="building" name={name} />
                    {NAMES[name]}
                  </span>
                </th>
                <td>
                  <span className="sr-only">
                    {built} of {total} built
                  </span>
                  <Pips built={built} total={total} />
                </td>
                <td className="text-right whitespace-nowrap">
                  {cost === null ? (
                    'All built'
                  ) : (
                    <span title="The next one: wood it costs, and points it scores">
                      <span className="text-muted">Next </span>
                      <strong className="font-semibold">{cost}</strong> wood,{' '}
                      <strong className="font-semibold">+{points}</strong>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Facts>
        {turn && (
          <Fact label="Actions" title="Actions left. Bird cards can be spent for more">
            <span className="rounded bg-ink px-1.5 text-panel">{turn.actionsLeft}</span>
          </Fact>
        )}
        <Fact label="Wood" title={`On the map, with ${seat.supply.wood ?? 0} left to place`}>
          {wood}
        </Fact>
        <SupplyFact seat={seat.seat} piece="warrior" label="Warriors left" title="Warriors not on the map">
          {seat.supply.warrior ?? 0}
        </SupplyFact>
        {/* While it stands, the map shows where. */}
        {!keep && !seat.supply.keep && (
          <SupplyFact seat={seat.seat} piece={{ kind: 'token', name: 'keep' }} label="Keep">
            Lost
          </SupplyFact>
        )}
      </Facts>
    </div>
  );
}

function Pips({ built, total }: { built: number; total: number }) {
  return (
    <span aria-hidden="true" className="flex gap-0.5">
      {Array.from({ length: total }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: places on a track
          key={i}
          className={`size-2.5 rounded-xs border ${i < built ? 'border-ink bg-player-orange' : 'border-edge'}`}
        />
      ))}
    </span>
  );
}

export function MarquiseDetails({ seat, places, clearing }: PanelProps) {
  const { tracks, draw } = seat.summary as MarquiseSummary;
  const wood = Map.groupBy(
    places.filter((p) => p.name === 'wood'),
    (p) => p.at,
  );
  return (
    <>
      {BUILDINGS.map((name) => {
        const { built, cost, points } = tracks[name];
        const at = places.filter((p) => p.name === name).map((p) => clearing(p.at));
        return (
          <Block key={name} title={`${NAMES[name]}: ${built} of ${built + (seat.supply[name] ?? 0)} built`}>
            <p className="text-muted">{DOES[name]}</p>
            {cost !== null && (
              <p>
                The next one costs {cost} wood and scores {points}.
              </p>
            )}
            {at.length > 0 && <p>In {at.join(', ')}.</p>}
          </Block>
        );
      })}
      <Block title="Wood on the map">
        {wood.size === 0 ? (
          <p>None.</p>
        ) : (
          <ul>
            {[...wood].map(([at, list]) => (
              <li key={at}>
                {clearing(at)}: {list.length}
              </li>
            ))}
          </ul>
        )}
        <p className="text-muted">
          Wood pays for a building if clearings the Marquise rules connect the two.
        </p>
      </Block>
      <Block title="Every Evening">
        <p>
          Draws {draw} {draw === 1 ? 'card' : 'cards'}, then discards down to 5.
        </p>
      </Block>
      <Block title="Keep">
        <p className="text-muted">
          Nobody else can place pieces in its clearing. While it stands, a matching card brings removed
          warriors back to it (Field Hospitals).
        </p>
      </Block>
    </>
  );
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-0.5">
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>
);
