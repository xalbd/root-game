import { CAPTAINS, type KnavesSummary, type Location } from '@root/engine';
import type { ReactNode } from 'react';
import { count, join } from '../../lib/names.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { CAPTAIN_WORDS, captainCard } from './words.ts';

export function KnavesDetails({ seat, clearing, places, others }: PanelProps) {
  const { captains, acting, prisoners, points } = seat.summary as KnavesSummary;
  const where = (at: Location | null) =>
    !at ? 'not on the map' : at.at === 'forest' ? `in forest ${at.forest}` : `in ${clearing(at.clearing)}`;
  const acclaim = places.filter((p) => p.name === 'acclaim').map((p) => clearing(p.at));
  return (
    <>
      <Block title="Captains">
        {captains.map(({ captain, at, isSpent }) => (
          <p key={captain} {...reads(captainCard(captain))}>
            {CAPTAINS[captain].name}: <WithPlaces text={where(at)} />
            {captain === acting ? ', acts now' : isSpent ? ', has acted' : ''}. {CAPTAIN_WORDS[captain].text}
          </p>
        ))}
        <p className="text-muted">{parts.captains?.text}</p>
      </Block>
      <Block title="Prisoners">
        <p>
          {prisoners.length === 0
            ? 'None'
            : join(
                prisoners.map((p) => `${p.count} of ${others.find((x) => x.seat === p.seat)?.name ?? 'you'}`),
              )}
          , for {count(points.prisoners, 'point')} in the Evening
        </p>
        <p className="text-muted">{parts.prisoners?.text}</p>
      </Block>
      <Block title="Acclaim">
        <p>
          {acclaim.length === 0 ? 'None' : <WithPlaces text={join(acclaim)} />}, for{' '}
          {count(points.acclaim, 'point')} in the Evening
        </p>
        <p className="text-muted">
          An enemy who removes acclaim has to put a Skunk into a forest next to it.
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
