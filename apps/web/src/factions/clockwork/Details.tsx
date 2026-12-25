import { cardArt } from '../../lib/art.ts';
import { LawRef } from '../../ui/LawRef.tsx';
import type { PanelProps } from '../types.ts';
import { changesOf, charactersOf } from './choice.ts';
import { summaryOf } from './order.ts';

/** Every card that changes how this bot plays, whole. */
export function BotDetails({ seat }: PanelProps) {
  const summary = summaryOf(seat);
  const characters = charactersOf(seat.faction).filter((x) => x.id === summary.character);
  const all = [...characters, ...changesOf(seat.faction, summary)];
  return (
    <section className="grid gap-1">
      <h3 className="font-semibold">How it plays</h3>
      <p>
        When it can choose between clearings, it goes by what its board says, and then by the order that the
        map shows while you read this: 1st, 2nd, 3rd. <LawRef rule="Rootbotics 2.1" />
      </p>
      <ul className="grid gap-1.5 empty:hidden">
        {all.map(({ id, name, text, card }) => (
          <li key={id} className="flex gap-2">
            {card && (
              <img src={cardArt(card)} alt="" className="w-20 shrink-0 self-start rounded-md shadow-sm" />
            )}
            <p>
              <strong className="font-semibold">{name}:</strong> {text}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
