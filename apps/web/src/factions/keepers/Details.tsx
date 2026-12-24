import { type KeepersSummary, RELICS, RETINUE_LIMIT, wayType } from '@root/engine';
import type { ReactNode } from 'react';
import { count, join, suitName, upper } from '../../lib/names.ts';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { type Helper, helpersIn } from './retinue.ts';
import { RELIC_NAMES, SLOT_IDS, SLOTS } from './words.ts';

export function KeepersDetails({ seat, clearing, places }: PanelProps) {
  const { recovered, hidden, draw } = seat.summary as KeepersSummary;
  const size = SLOT_IDS.reduce((n, slot) => n + helpersIn(seat, slot).length, 0);
  const ways = places.flatMap(({ name, at }) => {
    const relic = wayType(name);
    return relic ? [`${clearing(at)} for ${RELIC_NAMES[relic].many}`] : [];
  });
  const listed = (values: number[]) => (values.length > 0 ? join(values.map(String)) : 'none');
  return (
    <>
      <Block title={`Retinue: ${size} of ${RETINUE_LIMIT} cards`}>
        {SLOT_IDS.map((slot) => (
          <p key={slot}>
            {SLOTS[slot].name}: {join(helpersIn(seat, slot).map(nameOf)) || 'nobody'}
          </p>
        ))}
        <p className="text-muted">{parts.retinue?.text}</p>
      </Block>
      <Block title="Waystations">
        <p>{ways.length > 0 ? <WithPlaces text={join(ways)} /> : 'None on the map'}</p>
        <p>Draws {count(draw, 'card')} every Evening.</p>
        <p className="text-muted">{parts.waystations?.text}</p>
      </Block>
      <Block title="Relics">
        {RELICS.map((relic) => (
          <p key={relic}>
            {upper(RELIC_NAMES[relic].many)}: recovered {listed(recovered[relic])}, not turned over yet{' '}
            {listed(hidden[relic])}
          </p>
        ))}
        <p className="text-muted">{parts.relics?.text}</p>
      </Block>
    </>
  );
}

const nameOf = ({ card, name, suit, done }: Helper) =>
  `${name}${card ? ` (${suitName(suit)})` : ''}${done ? ', has acted' : ''}`;

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-0.5">
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>
);
