import type { FactionModule } from '../core/module.ts';
import { UNDRAFTED } from '../core/seats.ts';

/** A seat whose player hasn't chosen a faction yet (Law 19.8.3). */
export const undrafted: FactionModule = {
  id: UNDRAFTED,
  setupOrder: '',
  pieces: {},
  initial: () => null,
  phases: {},
  frames: {},
  crafters: () => [],
  evolve(_own, e) {
    throw new Error(`unknown event ${e.type}`);
  },
  redact(e) {
    throw new Error(`${e.type} has no visibility rule`);
  },
  summary: () => null,
};
