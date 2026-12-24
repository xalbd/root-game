import { type CorvidSummary, PLOTS } from '@root/engine';
import type { ReactNode } from 'react';
import { count, join } from '../../lib/names.ts';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { PLOT_WORDS } from './words.ts';

export function CorvidDetails({ seat, clearing }: PanelProps) {
  const { up, down, points, draw } = seat.summary as CorvidSummary;
  const listed = (at: string[]) => (at.length > 0 ? <WithPlaces text={join(at.map(clearing))} /> : 'none');
  return (
    <>
      <Block title="Plots on the map">
        <p>Face down: {listed(down)}</p>
        <ul>
          {PLOTS.map((plot) => {
            const { name, text } = PLOT_WORDS[plot];
            return (
              <li key={plot}>
                {name}, face up: {listed(Object.keys(up).filter((at) => up[at] === plot))}.{' '}
                <span className="text-muted">{text}</span>
              </li>
            );
          })}
        </ul>
        <p className="text-muted">There are two of each. {parts.plots?.text}</p>
      </Block>
      <Block title="Next turn">
        <p>
          The next plot they flip scores {count(points, 'point')}. They draw {count(draw, 'card')} in the
          Evening, or take one more action instead.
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
