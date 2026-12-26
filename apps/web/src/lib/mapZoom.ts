import { create } from 'zustand';

/** How much larger than the whole map it is shown, on a phone. */
export const MAX_ZOOM = 3;
/** What a press of the button does, which is for whoever can't pinch. */
const STEP = 1.8;

export const useZoom = create<{ zoom: number }>(() => ({ zoom: 1 }));
export const setZoom = (zoom: number) =>
  useZoom.setState({ zoom: Math.min(MAX_ZOOM, Math.max(1, Math.round(zoom * 100) / 100)) });
export const showWholeMap = () => setZoom(1);
/** Larger, or all of it again. */
export const toggleZoom = () => setZoom(useZoom.getState().zoom > 1 ? 1 : STEP);
