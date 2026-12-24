import type { CardInfo, CraftCost, HirelingInfo, HirelingWhen, QuestInfo } from '@root/engine';
import { type ReactNode, useState } from 'react';
import { factionUi } from '../factions/index.ts';
import { cardArt, hirelingCard, isWide } from '../lib/art.ts';
import { count, itemName } from '../lib/names.ts';
import { ItemIcon, SuitIcon, SuitPill } from './icons.tsx';

/** A picture of the whole card. The same in words is for screen readers, and for everyone if it doesn't load. */
function Pictured({ id, children }: { id: string; children: ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (failed) return children;
  return (
    <>
      <img
        src={cardArt(id)}
        alt=""
        className={`mx-auto w-full rounded-xl ${isWide(id) ? '' : 'max-w-72'}`}
        onError={() => setFailed(true)}
      />
      <div className="sr-only">{children}</div>
    </>
  );
}

export const CardFace = ({ card }: { card: CardInfo }) => (
  <Pictured key={card.id} id={card.id}>
    <CardWords card={card} />
  </Pictured>
);
export const QuestFace = ({ quest }: { quest: QuestInfo }) => (
  <Pictured key={quest.id} id={quest.id}>
    <QuestWords quest={quest} />
  </Pictured>
);

export const HirelingFace = ({ hireling }: { hireling: HirelingInfo }) => (
  <Pictured key={hireling.id} id={hirelingCard(hireling.id)}>
    <HirelingWords hireling={hireling} />
  </Pictured>
);
/** What the icons on the card say (Law 22.2). */
const WHEN: Record<HirelingWhen, string> = {
  setup: 'Setup',
  hired: 'When hired',
  always: 'Always',
  birdsong: 'Start of Birdsong',
  daylight: 'Once in Daylight',
};
export const HirelingWords = ({ hireling }: { hireling: HirelingInfo }) => (
  <ul className="grid gap-1 text-sm leading-snug">
    {hireling.lines.map(({ when, text }) => (
      <li key={text}>
        <strong className="font-semibold">{WHEN[when]}:</strong> {text}
      </li>
    ))}
  </ul>
);

/** Suit, name, what it does and what it costs to craft. */
function CardWords({ card }: { card: CardInfo }) {
  const { name, suit, text } = card;
  return (
    <span
      className="flex min-h-39 w-full max-w-72 flex-col gap-1.5 rounded-lg border border-edge border-t-8 bg-panel p-2.5"
      style={{ borderTopColor: `var(--color-suit-${suit})` }}
    >
      <SuitPill suit={suit} />
      <strong className="text-base leading-tight font-semibold">{name}</strong>
      {card.kind === 'item' ? (
        <span className="flex items-center gap-2 text-sm leading-tight">
          <ItemIcon item={card.item} />
          <span>
            {itemName(card.item)}, <span className="whitespace-nowrap">{count(card.points, 'point')}</span>
          </span>
        </span>
      ) : (
        <span className="text-sm">{text}</span>
      )}
      {'cost' in card && (
        <span className="mt-auto flex items-center gap-1 text-xs text-muted">
          <span aria-hidden="true">Cost</span>
          <Cost cost={card.cost} />
        </span>
      )}
    </span>
  );
}

function QuestWords({ quest: { suit, items } }: { quest: QuestInfo }) {
  return (
    <div className="grid gap-2">
      <SuitPill suit={suit} />
      <p>
        In a {suit} clearing, the Vagabond can complete this quest by turning{' '}
        {items[0] === items[1] ? 'both of these' : 'these two'} items face down:
      </p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {items.map((item, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the same item can be needed twice
          <li key={i} className="flex items-center gap-1.5 font-medium">
            <ItemIcon item={item} className="size-7" /> {itemName(item)}
          </li>
        ))}
      </ul>
      <p className="text-muted">
        The reward is either 2 cards, or 1 point for each completed quest of this suit, this one included.
      </p>
    </div>
  );
}

/** One suit per crafting piece needed. */
export function Cost({ cost, className = 'size-4.5' }: { cost: CraftCost; className?: string }) {
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      <span className="sr-only">Cost: {costText(cost)}</span>
      {cost.map((suit, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the same suit can be needed several times
        <SuitIcon key={i} suit={suit} className={className} />
      ))}
    </span>
  );
}

/** "fox, rabbit, mouse", "2 fox" or "4 of any suit" */
export function costText(cost: CraftCost): string {
  return [...Map.groupBy(cost, (suit) => suit)]
    .map(([suit, { length: n }]) => (suit === 'any' ? `${n} of any suit` : n > 1 ? `${n} ${suit}` : suit))
    .join(', ');
}

/** What a card does, in one line. */
export const cardText = (card: CardInfo): string =>
  card.kind === 'item' ? `${itemName(card.item)}, ${count(card.points, 'point')}` : card.text;

/** What crafting it gives, and what it takes: mostly crafting pieces that can't be used again this turn (Law 4.1.1). */
export function craftText(card: CardInfo, faction: string): string {
  if (!('cost' in card)) return cardText(card);
  const price =
    factionUi(faction).craftsWith?.(card.cost.length) ?? `Uses up crafting this turn: ${costText(card.cost)}`;
  return `${cardText(card).replace(/\.$/, '')}. ${price}.`;
}
