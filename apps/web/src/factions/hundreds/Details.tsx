import { type HundredsSummary, MOOD_IDS, MOODS } from '@root/engine';
import type { ReactNode } from 'react';
import { thingOf } from '../../lib/choose.ts';
import { count, itemsInText, join } from '../../lib/names.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { MOOD_WORDS } from './words.ts';

export function HundredsDetails({ seat, clearing, places }: PanelProps) {
  const { mood, hoard, oppressed, points } = seat.summary as HundredsSummary;
  const at = seat.champions?.[0]?.at;
  const listed = (at: string[]) => (at.length > 0 ? <WithPlaces text={join(at.map(clearing))} /> : 'none');
  const placesOf = (name: string) => places.filter((p) => p.name === name).map((p) => p.at);
  const closed = (id: (typeof MOOD_IDS)[number]) => seat.items.some((x) => x.item === MOODS[id].item);
  return (
    <>
      <Block title={`Mood: ${MOODS[mood].name}`}>
        <p {...reads(mood)}>{MOOD_WORDS[mood].text}</p>
      </Block>
      <Block title="On the map">
        <p>
          Warlord:{' '}
          {at ? (
            <WithPlaces text={clearing(thingOf(at).split(':')[1] ?? '')} />
          ) : (
            'gone, a new one is anointed next Birdsong'
          )}
        </p>
        <p>Strongholds: {listed(placesOf('stronghold'))}</p>
        <p>Mobs: {listed(placesOf('mob'))}</p>
        <p className="text-muted">{parts.mobs?.text}</p>
      </Block>
      <Block title="Oppressed now">
        <p>
          {listed(oppressed)}, for {count(points, 'point')} in the Evening
        </p>
      </Block>
      <Block title="The Hoard">
        <p>
          Command {hoard.command.strength}: {itemsOf(hoard.command)}. {parts.command?.text}
        </p>
        <p>
          Prowess {hoard.prowess.strength}: {itemsOf(hoard.prowess)}. {parts.prowess?.text}
        </p>
      </Block>
      <Block title="Every mood">
        <ul>
          {MOOD_IDS.map((id) => (
            <li key={id}>
              <strong className="font-semibold" {...reads(id)}>
                {MOODS[id].name}
              </strong>
              {closed(id) && ' (closed by the Hoard)'}: {MOOD_WORDS[id].text}
            </li>
          ))}
        </ul>
        <p className="text-muted">{parts.mood?.text}</p>
      </Block>
    </>
  );
}

const itemsOf = ({ items }: HundredsSummary['hoard']['command']) =>
  items.length > 0 ? join(itemsInText(items)) : 'no items';

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-0.5">
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>
);
