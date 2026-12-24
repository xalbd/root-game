import type { DiasporaSummary } from '@root/engine';
import type { ReactNode } from 'react';
import { count, join } from '../../lib/names.ts';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { SuitPoints } from './SuitPoints.tsx';

export function DiasporaDetails({ seat, clearing, places }: PanelProps) {
  const { left, draw, points } = seat.summary as DiasporaSummary;
  const listed = (name: string) => {
    const at = places.filter((p) => p.name === name).map((p) => clearing(p.at));
    return at.length > 0 ? <WithPlaces text={join(at)} /> : 'none';
  };
  return (
    <>
      <Block title="Enclaves">
        <p>Peaceful: {listed('peaceful')}</p>
        <p>Militant: {listed('militant')}</p>
        <p>{left} left to place</p>
        <p className="text-muted">{parts.enclaves?.text}</p>
      </Block>
      <Block title="Fears Come to Pass">
        <p className="text-muted">{parts.fears?.text}</p>
      </Block>
      <Block title="Negotiations">
        <p className="text-muted">{parts.negotiations?.text}</p>
      </Block>
      <Block title="Evening">
        <div className="flex items-center gap-2">
          A card scores <SuitPoints points={points} />
        </div>
        <p>Draws {count(draw, 'card')} as things stand.</p>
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
