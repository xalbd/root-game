import type { Option } from '@root/engine';
import { stageOf, type Thing, thingOf } from '../lib/choose.ts';
import { useHeld } from '../lib/drag.ts';
import { droppedOn } from '../lib/drop.ts';
import { openDecision, useRoom } from '../lib/store.ts';

/** The one option that the player is about to take, if there is only one. */
function useAboutTo(): Option | null {
  const held = useHeld((s) => s.held);
  const room = useRoom();
  const decision = openDecision(room);
  if (!decision) return null;
  if (held) {
    const ids = held.over ? droppedOn(decision, held.grab, held.over) : [];
    return ids.length === 1 ? (decision.options.find((o) => o.id === ids[0]) ?? null) : null;
  }
  const stage = stageOf(decision, room.draft);
  return stage.at === 'confirm' ? stage.option : null;
}

/** Whether pieces of this kind here will be used up by what the player is about to do. */
export function useIsCost(piece: Thing, place: Thing): boolean {
  const option = useAboutTo();
  return option?.costs?.some((c) => thingOf(c.subject) === piece && thingOf(c.from) === place) ?? false;
}
