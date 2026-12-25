import { type DraftCard, type FactionId, type Option, rules } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { cardArt, setupCard } from '../lib/art.ts';
import { gesture } from '../lib/store.ts';
import { reads } from './CardZoom.tsx';
import { PlayerMark } from './PlayerMark.tsx';

/** The factions that are left in a draft (Law 19.8.2), as the setup cards that lie beside the map. */
export function DraftPool({ cards, options = [] }: { cards: DraftCard[]; options?: Option[] }) {
  return (
    <ul className="flex h-full justify-center gap-1.5">
      {cards.map((card) => (
        <PoolCard
          key={card.faction}
          card={card}
          option={options.find((o) => o.id === card.faction)}
          isCrowded={cards.length > MOST_WITH_CARD}
        />
      ))}
    </ul>
  );
}

/** The same for whoever has a faction already, in little room. */
export const DraftLeft = ({ cards }: { cards: DraftCard[] }) => (
  <section aria-label="Factions left to choose" className="panel shrink-0 p-2">
    <h2 className="text-sm font-semibold">Factions left to choose</h2>
    <ul className="mt-1 flex flex-wrap gap-1.5">
      {cards.map(({ faction }) => (
        <li
          key={faction}
          {...reads(setupCard(faction))}
          className="flex items-center gap-1 rounded-full bg-track py-0.5 pr-2 pl-0.5 text-sm"
        >
          <PlayerMark faction={faction} className="size-5.5" />
          {factionUi(faction).name}
        </li>
      ))}
    </ul>
  </section>
);

const isMilitant = (id: FactionId) => rules.factions[id]?.isMilitant === true;

/** With more than this, only the words fit, and the card comes up when it is pointed at. */
const MOST_WITH_CARD = 4;

function PoolCard({
  card: { faction, beside = [], isLocked },
  option,
  isCrowded,
}: {
  card: DraftCard;
  option: Option | undefined;
  isCrowded: boolean;
}) {
  const { name, intro, dealtBeside } = factionUi(faction);
  const about = [intro?.difficulty.split(':')[0], isMilitant(faction) && 'militant']
    .filter(Boolean)
    .join(', ');
  // Such as the Vagabond's character.
  const others = beside.length > 0 && (
    <span className="flex justify-center gap-0.5">
      <span className="sr-only">With {beside.map((id) => dealtBeside?.name(id) ?? id).join(', ')}.</span>
      {beside.map((id) => (
        <img
          key={id}
          src={cardArt(dealtBeside?.card(id) ?? id)}
          alt=""
          {...reads(dealtBeside?.card(id) ?? id)}
          className={`rounded-xs bg-[#47505f] shadow ${isCrowded ? 'h-8' : 'h-11'}`}
        />
      ))}
    </span>
  );
  const face = (
    <span className="flex h-full min-h-0 gap-2 p-1.5 text-left">
      {!isCrowded && (
        <span className="flex w-2/5 shrink-0 flex-col justify-center gap-1">
          <img
            src={cardArt(setupCard(faction))}
            alt=""
            // Dealt face up but turned on its side (Law 19.8.2.2).
            className={`min-h-0 rounded-sm object-contain ${isLocked ? 'scale-75 rotate-90' : ''}`}
          />
          {others}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-1.5">
          <PlayerMark faction={faction} className="size-6 shrink-0" />
          <strong className="font-heading text-sm leading-4 font-normal text-balance">{name}</strong>
        </span>
        <span className="flex flex-wrap items-center justify-between gap-1 text-xs leading-tight font-semibold">
          {isLocked ? 'Only once a militant one is taken' : about}
          {isCrowded && others}
        </span>
        <span className="text-xs leading-tight">{intro?.style}</span>
      </span>
    </span>
  );
  const look = `min-w-0 max-w-72 flex-1 overflow-hidden rounded-md bg-[#fffdf8] text-[#23201a] ${isLocked ? 'opacity-75' : ''}`;
  return (
    <li className="contents">
      {option ? (
        <button
          type="button"
          {...reads(setupCard(faction))}
          className={`board-piece board-piece-can ${look}`}
          onClick={() => gesture({ type: 'pick', picks: { id: option.id } })}
        >
          {face}
        </button>
      ) : (
        <div {...reads(setupCard(faction))} className={look}>
          {face}
        </div>
      )}
    </li>
  );
}
