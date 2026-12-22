import { create } from 'zustand';

/** Whether this player reads the map as a table of clearings. Until the page is loaded again. */
export const useMapAsText = create<{ on: boolean }>(() => ({ on: false }));
export const showMapAsText = (on: boolean) => useMapAsText.setState({ on });
