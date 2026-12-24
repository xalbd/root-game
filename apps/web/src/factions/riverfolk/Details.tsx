import { type RiverfolkSummary, SERVICES } from '@root/engine';
import type { ReactNode } from 'react';
import { openWithin } from '../../lib/details.ts';
import { join, suitName } from '../../lib/names.ts';
import { CardChip } from '../../ui/CardChip.tsx';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { Purse, totalIn } from './Purse.tsx';
import { POSTS, SERVICE_EFFECTS, SERVICE_LABELS, SUITS } from './words.ts';

export function RiverfolkDetails({ seat, others, places, clearing }: PanelProps) {
  const { costs, posts, perTurn } = seat.summary as RiverfolkSummary;
  const box = (id: string, title: string) => (
    <Block title={`${title}: ${totalIn(seat, id)}`}>
      <p className="text-muted">{parts[id]?.text}</p>
      <Purse seat={seat} others={others} box={id} />
    </Block>
  );
  return (
    <>
      <Block title="Services">
        <ul className="grid gap-1">
          {SERVICES.map((service) => (
            <li key={service}>
              <strong className="font-semibold">
                {SERVICE_LABELS[service]}, costs {costs[service] ?? '?'}:
              </strong>{' '}
              {SERVICE_EFFECTS[service]}
            </li>
          ))}
        </ul>
        <p>
          How many each player can buy in a turn, as it stands:{' '}
          {join(others.map((o) => `${o.name} ${perTurn[o.seat] ?? 1}`))}.
        </p>
        <p className="text-muted">{parts.services?.text}</p>
      </Block>
      {seat.hand && (
        <Block title={`Hand: ${seat.hand.length}`}>
          <p className="text-muted">It always lies open.</p>
          <ul className="flex flex-wrap gap-1.5">
            {seat.hand.map((card) => (
              <li key={card} className="max-w-full">
                <CardChip card={card} onOpen={() => openWithin({ type: 'card', card })} />
              </li>
            ))}
          </ul>
        </Block>
      )}
      {box('payments', 'Payments')}
      {box('funds', 'Funds')}
      {box('committed', 'Committed')}
      <Block title="Trade posts">
        <ul>
          {SUITS.map((suit) => {
            const at = places.filter((p) => p.name === POSTS[suit]).map((p) => clearing(p.at));
            const { empty, gone } = posts[suit];
            return (
              <li key={suit}>
                {suitName(suit)}: {3 - empty} left
                {at.length > 0 && (
                  <>
                    , in <WithPlaces text={join(at)} />
                  </>
                )}
                {gone > 0 && `, ${gone} out of the game`}
              </li>
            );
          })}
        </ul>
        <p className="text-muted">{parts.posts?.text}</p>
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
