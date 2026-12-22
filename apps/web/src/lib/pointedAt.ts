import type { ClearingId } from '@root/engine';
import { create } from 'zustand';

/** The clearings that a line of text beside the map is about, while the pointer is on it. */
export const usePointedAt = create<{ places: readonly ClearingId[] }>(() => ({ places: [] }));

/** For the element with the text. */
export const pointsAt = (places: readonly ClearingId[]) => ({
  onPointerEnter: () => usePointedAt.setState({ places }),
  onPointerLeave: () => usePointedAt.setState({ places: [] }),
});
