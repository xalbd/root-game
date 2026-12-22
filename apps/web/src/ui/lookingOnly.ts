import { createContext, useContext } from 'react';

/** Around another player's board, so that nothing on it is yours to press, pick up or drop on. */
export const LookingOnly = createContext(false);
export const useLookingOnly = () => useContext(LookingOnly);
