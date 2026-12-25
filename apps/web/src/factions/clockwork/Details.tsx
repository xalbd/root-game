import { cardArt } from '../../lib/art.ts';
import type { PanelProps } from '../types.ts';
import { summaryOf } from './Board.tsx';
import { cardsOf, charactersOf } from './choice.ts';

/** Every card that changes how this bot plays, whole. */
export function BotDetails({ seat }: PanelProps) {
  const summary = summaryOf(seat);
  const characters = charactersOf(seat.faction).filter((x) => x.id === summary.character);
  return (
    <section className="grid gap-1">
      <h3 className="font-semibold">How it plays</h3>
      <ul className="grid gap-1.5">
        {[...characters, ...cardsOf(seat.faction, summary)].map(({ id, name, text, card }) => (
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
