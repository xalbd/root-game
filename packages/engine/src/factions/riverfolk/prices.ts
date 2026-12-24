import type { Option } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { COSTS, SERVICE_NAMES, SERVICES } from './board.ts';
import { ownOf } from './state.ts';

/** Law 11.3.5 and 11.6.2: every space where a service marker is not. */
export const priceOptions = (g: Game, seat: Seat): Option[] =>
  SERVICES.flatMap((service) =>
    COSTS.filter((cost) => cost !== ownOf(g, seat).costs[service]).map((cost) => ({
      id: `price:${service}:${cost}`,
      action: 'price',
      label: `${SERVICE_NAMES[service]}: cost ${cost}`,
    })),
  );
export const arePricesSet = (g: Game, seat: Seat): boolean =>
  SERVICES.every((service) => ownOf(g, seat).costs[service] !== null);

/** Carry out a choice from `priceOptions`. */
export function setPrice(c: Ctx, seat: Seat, o: Option) {
  const [, name, cost] = o.id.split(':');
  const service = SERVICES.find((x) => x === name);
  if (!service) throw new Error(`${o.id} is no price`);
  c.emit({ type: 'faction', seat, event: { type: 'costSet', service, cost: Number(cost) } });
}
