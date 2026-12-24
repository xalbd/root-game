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
        <PoolCard key={card.faction} card={card} option={options.find((o) => o.id === card.faction)} />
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

function PoolCard({
  card: { faction, beside = [], isLocked },
  option,
}: {
  card: DraftCard;
  option: Option | undefined;
}) {
  const { name, intro, dealtBeside } = factionUi(faction);
  const militant = isMilitant(faction);
  const face = (
    <span className="flex h-full min-h-0 flex-col items-center gap-0.5 p-1 text-center">
      <span className="flex min-h-0 flex-1 items-center justify-center gap-0.5">
        <img
          src={cardArt(setupCard(faction))}
          alt=""
          // Dealt face up but turned on its side (Law 19.8.2.2).
          className={`h-full rounded-sm shadow ${isLocked ? 'scale-75 rotate-90' : ''}`}
        />
        {beside.length > 0 && (
          <span className={`grid h-full content-center gap-0.5 ${beside.length > 1 ? 'grid-cols-2' : ''}`}>
            {beside.map((id) => (
              <img
                key={id}
                src={cardArt(dealtBeside?.card(id) ?? id)}
                alt=""
                {...reads(dealtBeside?.card(id) ?? id)}
                className="h-12 rounded-xs bg-[#47505f] shadow"
              />
            ))}
          </span>
        )}
      </span>
      <strong className="font-heading text-sm leading-3.5 font-normal text-balance">{name}</strong>
      <span className="text-[0.6875rem] leading-3">
        {beside.length > 0 && (
          <span className="sr-only">With {beside.map((id) => dealtBeside?.name(id) ?? id).join(', ')}. </span>
        )}
        {isLocked ? 'Once a militant one is taken' : militant ? 'Militant' : intro?.difficulty.split(':')[0]}
      </span>
    </span>
  );
  const look = `min-w-0 max-w-44 flex-1 rounded-md bg-[#fffdf8] text-[#23201a] ${isLocked ? 'opacity-75' : ''}`;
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
