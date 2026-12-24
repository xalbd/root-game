import { type DuchySummary, MINISTER_RANKS, MINISTERS } from '@root/engine';
import type { ReactNode } from 'react';
import { count, join, warriors } from '../../lib/names.ts';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { DEEDS, ministersOf, RANK_NAMES } from './words.ts';

const PIECES = { citadel: 'Citadels', market: 'Markets', tunnel: 'Tunnels' };

export function DuchyDetails({ seat, places, clearing }: PanelProps) {
  const { swayed, crowns, atRisk, recruit, draw } = seat.summary as DuchySummary;
  return (
    <>
      <Block title={`Ministers: ${swayed.length} of 9`}>
        <p className="text-muted">{parts.ministers?.text}</p>
        {MINISTER_RANKS.map((rank) => (
          <div key={rank}>
            <h4 className="font-semibold">
              {RANK_NAMES[rank]}, {count(crowns[rank].left, 'crown')} left
              {crowns[rank].lost > 0 && `, ${crowns[rank].lost} out of the game`}
            </h4>
            <ul>
              {ministersOf(rank).map((id) => (
                <li key={id} className={swayed.includes(id) ? 'font-medium' : 'text-muted'}>
                  {MINISTERS[id].name}
                  {swayed.includes(id) && ' (swayed)'}: {DEEDS[id].text}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {atRisk.length > 0 && (
          <p>
            If a building is removed now, they lose{' '}
            {atRisk.length > 1 && 'one of these, whichever they choose: '}
            {join(atRisk.map((id) => `the ${MINISTERS[id].name}`))}.
          </p>
        )}
      </Block>
      <Block title="On the map">
        <ul>
          {Object.entries(PIECES).map(([name, title]) => {
            const at = places.filter((p) => p.name === name).map((p) => clearing(p.at));
            return (
              <li key={name}>
                {title}: {at.length > 0 ? <WithPlaces text={join(at)} /> : 'none'}
              </li>
            );
          })}
        </ul>
        <p className="text-muted">{parts.tunnels?.text}</p>
      </Block>
      <Block title="Every turn">
        <p>
          Places {warriors(recruit)} in the Burrow in Birdsong, and draws {count(draw, 'card')} in the
          Evening.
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
