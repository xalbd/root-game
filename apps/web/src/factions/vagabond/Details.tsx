import {
  CHARACTERS,
  findQuest,
  POINTS_FOR_AIDING_ALLY,
  type Relationship,
  STEPS,
  type VagabondSummary,
} from '@root/engine';
import type { ReactNode } from 'react';
import { cardArt } from '../../lib/art.ts';
import { count, itemName, join, suitName } from '../../lib/names.ts';
import { SuitIcon } from '../../ui/icons.tsx';
import { PlayerMark } from '../../ui/PlayerMark.tsx';
import type { PanelProps } from '../types.ts';
import { RELATIONSHIPS, SPECIAL } from './words.ts';

export function VagabondDetails({ seat, others }: PanelProps) {
  const { character, relationships, quests, itemLimit, draw } = seat.summary as VagabondSummary;
  return (
    <>
      {character && (
        <Block title={`Character: ${CHARACTERS[character].name}`}>
          <img src={cardArt(character)} alt="" className="mx-auto w-48 rounded-lg" />
          <p>
            {SPECIAL[character].name}
            {SPECIAL[character].cost === 'torch' && ', for a torch'}: {SPECIAL[character].text}
          </p>
        </Block>
      )}
      <Block title="Relationships">
        <ul className="grid gap-1">
          {others.map(({ seat: other, faction, name }) => {
            const status = relationships[other]?.status;
            if (!status) return null; // the other Vagabond (Law 9.2.9)
            return (
              <li key={other} className="flex items-start gap-1.5">
                <PlayerMark faction={faction} className="size-6" />
                <span>
                  {name}: <strong className="font-semibold">{RELATIONSHIPS[status]}</strong>.{' '}
                  {nextStep(status, relationships[other]?.aided ?? 0)}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="text-muted">
          To aid, the Vagabond gives a player in their clearing a card of its suit or a bird, and turns an
          item face down. The Vagabond may then take one of that player’s crafted items in return.
        </p>
        <p className="text-muted">
          Removing a warrior turns its player hostile. Moving to a clearing with hostile warriors costs an
          extra boot. Allied warriors can move and attack together with the Vagabond.
        </p>
      </Block>
      <Block title="Open quests">
        {quests.open.length === 0 && <p>None left.</p>}
        <Quests ids={quests.open} />
        <p className="text-muted">
          In a clearing of its suit, a quest turns two items face down. It brings 2 cards, or 1 point for each
          completed quest of that suit.
        </p>
      </Block>
      <Block title={`Completed quests: ${quests.done.length}`}>
        <Quests ids={quests.done} />
      </Block>
      <Block title="Items">
        <p>
          Can carry {itemLimit}. Every Evening they draw {count(draw, 'card')}, then discard down to 5.
        </p>
        <p className="text-muted">
          Up to 3 each of face-up tea, coins and bags don’t count towards the limit. Tea turns 2 more items
          face up in Birdsong, coins draw 1 more card, and bags carry 2 more items.
        </p>
      </Block>
      <Block title="In battle">
        <p>
          Undamaged swords limit the hits they roll, and each hit they take damages an item. Without an
          undamaged sword they are defenseless.
        </p>
      </Block>
      <Block title="The pawn">
        <p className="text-muted">
          It can go anywhere without ruling, never rules a clearing and can’t be removed. Ending a turn in a
          forest repairs every item.
        </p>
      </Block>
    </>
  );
}

function nextStep(status: Relationship, aided: number): string {
  if (status === 'hostile') return 'Removing their pieces in battle on the Vagabond’s turn scores points.';
  if (status === 'allied') return `Each further aid scores ${count(POINTS_FOR_AIDING_ALLY, 'point')}.`;
  const step = STEPS[status];
  if (!step) return '';
  const times = `aid them ${count(step.aids, 'time')} in one turn`;
  const soFar = aided > 0 ? ` (${aided} so far)` : '';
  return `Next, ${RELATIONSHIPS[step.to]}: ${times}${soFar}, for ${count(step.points, 'point')}.`;
}

const Quests = ({ ids }: { ids: string[] }) => (
  <ul className="grid gap-1">
    {ids.map((id) => {
      const quest = findQuest(id);
      return (
        quest && (
          <li key={id} className="flex items-center gap-1.5">
            <SuitIcon suit={quest.suit} />
            <span>
              {quest.name} ({suitName(quest.suit)}): {join(quest.items.map(itemName))}
            </span>
          </li>
        )
      );
    })}
  </ul>
);

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-0.5">
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>
);
