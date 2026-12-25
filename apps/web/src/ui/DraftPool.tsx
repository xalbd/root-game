import { type DraftCard, type FactionId, type Option, type PlayerView, rules, UNDRAFTED } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { cardArt, setupCard } from '../lib/art.ts';
import { join, type Names } from '../lib/names.ts';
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

/** Who chooses after this, and for whoever has a faction already, from which. */
export function DraftLeft({ view, names }: { view: PlayerView; names: Names }) {
  const cards = view.seats.some((s) => s.seat === view.you && s.faction === UNDRAFTED) ? [] : view.draft;
  const order = draftOrder(view, names);
  if (!view.draft || (!order && !cards?.length)) return null;
  return (
    <section aria-label="Factions left to choose" className="panel shrink-0 p-2">
      {cards && cards.length > 0 && (
        <>
          <h2 className="text-sm font-semibold">Factions left to choose</h2>
          <ul className="my-1 flex flex-wrap gap-1.5">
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
        </>
      )}
      {order && <p className="text-sm">{order}</p>}
    </section>
  );
}

/** Law 19.8.3: the last player chooses first, and then it goes the other way round the table. */
function draftOrder(view: PlayerView, names: Names): string | null {
  const [now, ...then] = view.seats
    .filter((s) => s.faction === UNDRAFTED)
    .map((s) => s.seat)
    .sort((a, b) => b - a);
  // The one who has just chosen still sets up.
  const next = now === undefined || view.waitingOn[0]?.seat === now ? then : [now, ...then];
  if (next.length === 0) return null;
  const you = next.map((seat) => (seat === view.you ? 'you' : names.seat(seat)));
  return `${next.length === 1 ? 'Last to choose' : 'Next to choose, in this order'}: ${join(you)}.`;
}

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
  // Such as the Vagabond's character, or the Captains to choose from.
  const named = beside.map((id) => dealtBeside?.name(id) ?? id);
  const others = beside.length > 0 && (
    <span className="flex min-h-0 flex-1 items-start gap-1">
      {beside.length > 1 && <span className="sr-only">With {join(named)}.</span>}
      {beside.map((id) => (
        <img
          key={id}
          src={cardArt(dealtBeside?.card(id) ?? id)}
          alt=""
          {...reads(dealtBeside?.card(id) ?? id)}
          className="max-h-full min-h-0 w-[calc(25%-0.1875rem)] max-w-13 rounded-xs object-contain object-top"
        />
      ))}
    </span>
  );
  const face = (
    <span className="flex h-full min-h-0 gap-2 p-1.5 text-left">
      {!isCrowded && (
        <img
          src={cardArt(setupCard(faction))}
          alt=""
          // Dealt face up but turned on its side (Law 19.8.2.2).
          className={`max-h-full w-2/5 shrink-0 self-center rounded-sm object-contain ${isLocked ? 'scale-75 rotate-90' : ''}`}
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-1.5">
          <PlayerMark faction={faction} className="size-6 shrink-0" />
          <strong className="font-heading text-sm leading-4 font-normal text-balance">{name}</strong>
        </span>
        <span className="text-xs leading-tight font-semibold">
          {isLocked ? 'Only once a militant one is taken' : about}
          {named.length === 1 && `. As the ${named[0]}`}
        </span>
        <span className="text-xs leading-tight">{intro?.style}</span>
        {others}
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
