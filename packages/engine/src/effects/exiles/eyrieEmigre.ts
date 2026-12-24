import type { Ctx, EffectModule } from '../../core/module.ts';
import type { CardId, ClearingId, Seat } from '../../core/types.ts';
import {
  battleOptions,
  discard,
  enemiesOf,
  isBattleable,
  moveOptions,
  seatOf,
  takeBattle,
  takeMove,
} from '../../kit.ts';

const FRAME = 'eyrie-emigre';
type March = { seat: Seat; card: CardId; at?: ClearingId };

function fail(c: Ctx, { seat, card }: March) {
  c.pop();
  if (seatOf(c, seat).play.includes(card)) discard(c, seat, card, { zone: 'play', seat });
}

export const eyrieEmigre: EffectModule = {
  id: FRAME,
  frames: {
    [FRAME]: {
      enter(c, f) {
        const march = f.data as March;
        const { seat, card, at } = march;
        const ask = { seat, kind: FRAME, lawRef: '4.1.3', unavailable: [] };
        if (f.step === 'move') {
          const options = moveOptions(c, seat).map((o) => {
            const to = o.to?.at === 'clearing' ? o.to.clearing : null;
            const fights = to !== null && enemiesOf(c, seat).some((x) => isBattleable(c, to, x));
            return fights
              ? o
              : { ...o, note: [o.note, 'no battle there, so discards the card'].filter(Boolean).join(', ') };
          });
          if (options.length === 0) return fail(c, march);
          return c.ask({
            ...ask,
            prompt: 'Eyrie Émigré: move, then battle where you arrive.',
            options: options.map((o) => ({ ...o, card })),
          });
        }
        const options = at === undefined ? [] : battleOptions(c, seat, (x) => x === at);
        if (options.length === 0) return fail(c, march);
        c.ask({ ...ask, prompt: 'Eyrie Émigré: battle where you arrived.', options });
      },
      answer(c, f, _d, o, param) {
        const { seat, card } = f.data as March;
        if (o.action === 'battle') {
          c.pop();
          return takeBattle(c, seat, o);
        }
        c.goto('battle', {
          seat,
          card,
          ...(o.to?.at === 'clearing' && { at: o.to.clearing }),
        } satisfies March);
        takeMove(c, seat, o, param);
      },
    },
  },
  hooks: {
    onPhaseEnd: (_g, { seat, card }, phase) =>
      phase === 'birdsong' && card
        ? [
            {
              because: seat,
              kind: FRAME,
              step: 'move',
              data: { seat, card } satisfies March,
              label: 'Eyrie Émigré',
            },
          ]
        : [],
  },
};
