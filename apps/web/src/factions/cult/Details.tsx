import type { CultSummary } from '@root/engine';
import type { ReactNode } from 'react';
import { openWithin } from '../../lib/details.ts';
import { count, join, suitName } from '../../lib/names.ts';
import { CardChip } from '../../ui/CardChip.tsx';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { GARDENS, SUITS } from './words.ts';

export function CultDetails({ seat, places, clearing }: PanelProps) {
  const { outcast, hated, next, gardens, costs, draw } = seat.summary as CultSummary;
  const pile = (name: string) => seat.piles[name]?.cards ?? [];
  return (
    <>
      <Block title={`Outcast: ${outcast ? suitName(outcast) : 'not chosen yet'}${hated ? ' (Hated)' : ''}`}>
        <p className="text-muted">
          In clearings of this suit they can use acolytes. When their turn begins, the most common suit among
          the Lost Souls becomes the Outcast. If it already was, or if no suit has the most, it is Hated, and
          everything costs 1 acolyte less.
        </p>
      </Block>
      <Block title={`Lost Souls: ${pile('lostSouls').length}`}>
        <p className="text-muted">
          Every card that anybody discards or spends lands here until the Cult’s next turn begins.
        </p>
        {next.outcast && (
          <p>
            As they are now, the next Outcast is {suitName(next.outcast)}
            {next.hated && ', Hated'}.
          </p>
        )}
        <Cards cards={pile('lostSouls')} />
      </Block>
      {pile('revealed').length > 0 && (
        <Block title={`Revealed this turn: ${pile('revealed').length}`}>
          <p className="text-muted">These go back to their hand in the Evening.</p>
          <Cards cards={pile('revealed')} />
        </Block>
      )}
      <Block title={`Acolytes: ${seat.boxed}`}>
        <p>
          A battle or a move costs {costs.crusade}, converting a warrior {costs.convert}, and turning a
          building into a garden {costs.sanctify}.
        </p>
        <p className="text-muted">
          Each warrior they lose as the defender in battle becomes one, and a bird card in Daylight makes one.
        </p>
      </Block>
      <Block title="Gardens">
        <ul>
          {SUITS.map((suit) => {
            const at = places.filter((p) => p.name === GARDENS[suit]).map((p) => clearing(p.at));
            const { built, points } = gardens[suit];
            return (
              <li key={suit}>
                {suitName(suit)}: {built} built, a card scores {points}
                {at.length > 0 && (
                  <>
                    . In <WithPlaces text={join([...new Set(at)])} />
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-muted">
          They rule every clearing with a garden. For each garden removed, they discard a random card.
        </p>
      </Block>
      <Block title="Every Evening">
        <p>Takes back the revealed cards, crafts, draws {count(draw, 'card')}, then discards down to 5.</p>
      </Block>
    </>
  );
}

const Cards = ({ cards }: { cards: string[] }) => (
  <ul className="flex flex-wrap gap-1.5">
    {cards.map((card) => (
      <li key={card} className="max-w-full">
        <CardChip card={card} onOpen={() => openWithin({ type: 'card', card })} />
      </li>
    ))}
  </ul>
);

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-0.5">
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>
);
