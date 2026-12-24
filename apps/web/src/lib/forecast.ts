import type { BattleForecast, NamedHits, Seat } from '@root/engine';
import { count, join, type Names, warriors } from './names.ts';

const sum = (hits: NamedHits[]) => hits.reduce((n, h) => n + h.count, 0);

/** The fewest and most hits that a side deals, unless a card changes them. */
export function rangeOf(
  { rolled, extra, defenseless, shields }: BattleForecast,
  side: 'attacker' | 'defender',
) {
  const certain = sum(extra[side]) + (side === 'attacker' && defenseless ? 1 : 0);
  const ignored = shields?.[side === 'attacker' ? 'defender' : 'attacker'] ? 1 : 0;
  return { min: Math.max(0, certain - ignored), max: Math.max(0, certain + rolled[side] - ignored) };
}
/** "0 to 2 hits", "1 hit" */
export const rangeText = ({ min, max }: { min: number; max: number }) =>
  min === max ? count(max, 'hit') : `${min} to ${count(max, 'hit')}`;

/** What else to know before attacking, in short sentences. */
export function battleNotes(forecast: BattleForecast, you: Seat, defender: Seat, names: Names): string[] {
  const { attacker = you } = forecast;
  // Law 26.4.2: somebody else may have to attack.
  const isYou = attacker === you;
  const they = names.seat(attacker);
  const [who, whom] = isYou ? ['You', 'you'] : [they, they];
  const { extra, defenseless, swappedBy, helpers, mayAmbush, held, ambushes, cards, shields, joins } =
    forecast;
  const them = names.seat(defender);
  // Law 14.7.7: also the first hit of an ambush.
  const ambush = count(shields?.attacker ? 1 : 2, 'hit');
  const added = [
    ...extra.attacker.map((h) => `${h.name} gives ${whom} +${h.count}.`),
    ...(defenseless ? [`${them} is defenseless, which gives ${whom} +1.`] : []),
    ...extra.defender.map((h) => `${h.name} gives ${them} +${h.count}.`),
    ...(shields?.attacker
      ? [`${shields.attacker}: ${isYou ? 'you ignore' : `${they} ignores`} the first hit.`]
      : []),
    ...(shields?.defender ? [`${shields.defender}: ${them} ignores the first hit.`] : []),
  ];
  const usable = (seat: Seat) => cards.filter((c) => c.seat === seat).map((c) => names.card(c.card));
  const [yours, theirs] = [usable(attacker), usable(defender)];
  const together = helpers.map(({ seat, rolled }) => {
    const range = rangeOf({ ...forecast, rolled: { ...forecast.rolled, attacker: rolled } }, 'attacker');
    return `If ${names.seat(seat)} fights with ${whom}, ${isYou ? 'you deal' : `${they} deals`} ${rangeText(range)}.`;
  });
  const forced = (joins ?? []).map(({ side, count: n, seat }) =>
    side === 'attacker'
      ? `${warriors(n)} of ${names.seat(seat)} must fight for ${whom}.`
      : `${warriors(n)} of ${names.seat(seat)} must defend ${them} too, and take hits last.`,
  );
  const banishing = forecast.banishes
    ? [
        `${isYou ? 'Your' : `${they}'s`} hits move ${them}'s warriors to a clearing ${isYou ? 'you choose' : 'of their choice'}. What ${them} rolls does nothing.`,
      ]
    : [];
  const enlisted = (forecast.enlists ?? []).map(({ seat, rolled }) => {
    const range = rangeOf({ ...forecast, rolled: { ...forecast.rolled, defender: rolled } }, 'defender');
    return `${them} can enlist ${seat === you ? 'you' : names.seat(seat)}, and then deals ${rangeText(range)}.`;
  });
  return [
    ...banishing,
    ...forced,
    ...together,
    ...enlisted,
    ...added,
    swappedBy
      ? `${them} gets the higher roll (${swappedBy}).`
      : `${who} ${isYou ? 'get' : 'gets'} the higher roll.`,
    ...(theirs.length > 0 ? [`${them} may use ${join(theirs)}.`] : []),
    ...(yours.length > 0 ? [`${who} may use ${join(yours)}.`] : []),
    ...(!mayAmbush
      ? [`${them} can't ambush ${whom}.`]
      : ambushes
        ? [
            ambushes.length > 0
              ? `${them} can play ${join(ambushes.map(names.card))}, which would deal ${whom} ${ambush} first.`
              : `${them} holds no ambush for this clearing.`,
          ]
        : held > 0
          ? [`An ambush would deal ${whom} ${ambush} first. ${them} holds ${count(held, 'card')}.`]
          : []),
  ];
}
