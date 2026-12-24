import type { Option } from '../../core/decisions.ts';
import type { EffectModule, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Location, Seat } from '../../core/types.ts';
import { battleOptions, getCard, moveOptions, takeBattle, takeFromPlay, takeMove } from '../../kit.ts';

type On = { seat: Seat; card: CardId; at: Location };
type Plan = {
  id: string;
  after: 'moving' | 'attacking';
  prompt: string;
  options(g: Game, seat: Seat, at: Location): Option[];
};

/** "You may return this to hand to" do one thing more where you just moved or attacked. */
function goOn({ id, after, prompt, options }: Plan): EffectModule {
  const next = (g: Game, seat: Seat, card: CardId | null, at: Location) =>
    card && options(g, seat, at).length > 0
      ? [
          {
            because: seat,
            kind: id,
            step: 'ask',
            data: { seat, card, at } satisfies On,
            label: getCard(card).name,
          },
        ]
      : [];
  return {
    id,
    frames: {
      [id]: {
        enter(c, f) {
          const { seat, card, at } = f.data as On;
          const left = c.s.seats[seat]?.play.includes(card) ? options(c, seat, at) : [];
          if (left.length === 0) return c.pop();
          c.ask({
            seat,
            kind: id,
            lawRef: '4.1.3',
            prompt,
            options: [
              ...left.map((o) => ({
                ...o,
                consequences: [...(o.consequences ?? []), `${getCard(card).name} returns to your hand.`],
              })),
              { id: 'decline', action: 'decline', label: `Keep ${getCard(card).name} in play` },
            ],
            unavailable: [],
          });
        },
        answer(c, f, _d, o, param) {
          const { seat, card } = f.data as On;
          c.pop();
          if (o.action === 'decline') return;
          takeFromPlay(c, seat, card);
          if (o.action === 'battle') takeBattle(c, seat, o);
          else takeMove(c, seat, o, param);
        },
      },
    },
    hooks:
      after === 'moving'
        ? {
            onMoved: (g, { seat, card }, m) =>
              m.actor === seat &&
              g.s.turn.seat === seat &&
              m.pieces.some((p) => p.seat === seat && p.kind !== 'token')
                ? next(g, seat, card, m.to)
                : [],
          }
        : {
            onBattleEnd: (g, { seat, card }, b) =>
              b.attacker === seat ? next(g, seat, card, { at: 'clearing', clearing: b.at }) : [],
          },
  };
}

const isAt = (at: Location, place: Option['to']) =>
  (at.at === 'clearing' && place?.at === 'clearing' && place.clearing === at.clearing) ||
  (at.at === 'forest' && place?.at === 'forest' && place.forest === at.forest);
const battlesAt = (g: Game, seat: Seat, at: Location) =>
  at.at === 'clearing' ? battleOptions(g, seat, (x: ClearingId) => x === at.clearing) : [];

export const supplyTrain = goOn({
  id: 'supply-train',
  after: 'moving',
  prompt: 'Supply Train: move to or from where you arrived?',
  options: (g, seat, at) => moveOptions(g, seat).filter((o) => isAt(at, o.from) || isAt(at, o.to)),
});
export const raidingParty = goOn({
  id: 'raiding-party',
  after: 'moving',
  prompt: 'Raiding Party: battle where you arrived?',
  options: battlesAt,
});
export const standardBearer = goOn({
  id: 'standard-bearer',
  after: 'attacking',
  prompt: 'Standard Bearer: battle in the same clearing again?',
  options: battlesAt,
});
