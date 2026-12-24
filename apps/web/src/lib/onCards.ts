import { allCards, type CardId, findCard, rules, type Seat, type SeatView } from '@root/engine';

/** The box of its owner that stands for a crafted card, such as Coffin Makers, or undefined. */
function boxOf(card: CardId): string | undefined {
  const info = findCard(card);
  return info?.kind === 'effect' ? rules.effects[info.effect]?.box : undefined;
}

/** Whose warriors lie on a crafted card, and how many. */
export function warriorsOn(seat: Pick<SeatView, 'boxes'>, card: CardId): [Seat, number][] {
  const box = boxOf(card);
  const held = box === undefined ? {} : (seat.boxes?.[box] ?? {});
  return Object.entries(held).flatMap(([owner, n]) => (n > 0 ? [[Number(owner), n]] : []));
}
export const countOn = (seat: Pick<SeatView, 'boxes'>, card: CardId): number =>
  warriorsOn(seat, card).reduce((sum, [, n]) => sum + n, 0);

/** The name of the card that a box stands for, if it isn't one of the faction board. */
export const cardOfBox = (box: string | null): string | undefined =>
  box === null ? undefined : allCards().find((card) => boxOf(card.id) === box)?.name;
