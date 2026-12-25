import type { Decision, Option, Unavailable } from '@root/engine';
import { type Draft, emptyDraft, stageOf } from '../../lib/choose.ts';
import { isOwnDoing } from '../../lib/onTable.ts';
import { useRoom } from '../../lib/store.ts';
import { useLookingOnly } from '../lookingOnly.ts';

interface Asked {
  decision: Decision | null;
  draft: Draft;
}

/**
 * What this player is being asked, and what they have chosen so far. Nothing while they look back or are offline,
 * and nothing for what lies on somebody else's board.
 */
export function useAsked(): Asked {
  const { room, draft, status, lookingAt } = useRoom();
  const looking = useLookingOnly();
  const isOpen = !looking && room && !room.readOnly && status === 'live' && lookingAt === null;
  const decision = isOpen ? room.view?.decisions[0] : null;
  if (!decision) return { decision: null, draft: emptyDraft };
  return { decision, draft: draft.decisionId === decision.id ? draft : emptyDraft };
}

/** How things stand with one action. */
export function useAction(action: string): {
  options: Option[];
  /** Why it can't be done, if it might have been expected. */
  why: Unavailable | undefined;
  /** It was picked, and something about it is still open. */
  isChosen: boolean;
} {
  const { decision, draft } = useAsked();
  const faction = useRoom(({ room }) => room?.view?.seats.find((s) => s.seat === decision?.seat)?.faction);
  // What a faction can do in any battle, such as the Swift Strike of the Ronin.
  const isInBattle = decision?.kind === 'battle.effect' && action === 'use:faction';
  if (!decision || !faction || !(isInBattle || isOwnDoing(decision, faction)))
    return { options: [], why: undefined, isChosen: false };
  const options = decision.options.filter((o) => o.action === action);
  const stage = draft.steps.length > 0 ? stageOf(decision, draft) : null;
  const doing =
    stage?.at === 'choose' ? stage.known.action : stage && 'option' in stage ? stage.option.action : null;
  return {
    options,
    why: decision.unavailable.find((u) => u.action === action),
    isChosen: options.length > 0 && doing === action,
  };
}
