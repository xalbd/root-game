import type { CouncilSummary } from '@root/engine';
import type { ReactNode } from 'react';
import { count, join } from '../../lib/names.ts';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';

export function CouncilDetails({ seat, clearing, places }: PanelProps) {
  const { left, loyalists, draw, points } = seat.summary as CouncilSummary;
  const listed = (name: string) => {
    const at = places.filter((p) => p.name === name).map((p) => clearing(p.at));
    return at.length > 0 ? <WithPlaces text={join(at)} /> : 'none';
  };
  return (
    <>
      <Block title="Assemblies">
        <p>Governing: {listed('governing')}</p>
        <p>Closed: {listed('assembly')}</p>
        <p>{left} left to place</p>
        <p className="text-muted">{parts.assemblies?.text}</p>
        <p className="text-muted">{parts.peacekeepers?.text}</p>
      </Block>
      <Block title={`Loyalists: ${loyalists} of 4`}>
        <p className="text-muted">{parts.loyalists?.text}</p>
      </Block>
      <Block title="Evening">
        <p>Scores {count(points, 'point')} next time as things stand.</p>
        <p>Draws 1 card{draw > 0 && `, and ${draw} more if they craft nothing`}.</p>
        <p className="text-muted">{parts.oversee?.text}</p>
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
