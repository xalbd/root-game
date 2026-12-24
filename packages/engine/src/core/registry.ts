import type {
  EffectModule,
  FactionModule,
  Handlers,
  HirelingModule,
  LandmarkModule,
  Rules,
} from './module.ts';

/** Put modules together. Frame names are shared by all of them, so a clash is an error. */
export function createRules(
  shared: Handlers,
  factions: readonly FactionModule[],
  effects: readonly EffectModule[],
  landmarks: readonly LandmarkModule[] = [],
  hirelings: readonly HirelingModule[] = [],
): Rules {
  const handlers: Handlers = {};
  const others = [...effects, ...landmarks, ...hirelings].map((x) => x.frames ?? {});
  for (const frames of [shared, ...factions.map((f) => f.frames), ...others]) {
    for (const [kind, handler] of Object.entries(frames)) {
      // Factions may share one set of frames.
      if (handlers[kind] && handlers[kind] !== handler) throw new Error(`two frames are called ${kind}`);
      handlers[kind] = handler;
    }
  }
  return {
    handlers,
    factions: byId(factions),
    effects: byId(effects),
    landmarks: byId(landmarks),
    hirelings: byId(hirelings),
  };
}

function byId<T extends { id: string }>(modules: readonly T[]): Record<string, T> {
  const map: Record<string, T> = {};
  for (const m of modules) {
    if (map[m.id]) throw new Error(`${m.id} is registered twice`);
    map[m.id] = m;
  }
  return map;
}
