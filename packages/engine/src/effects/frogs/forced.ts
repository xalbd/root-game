import type { Option } from '../../core/decisions.ts';
import type { Ctx, EffectModule, FrameHandler, Game } from '../../core/module.ts';
import type { Json, Seat } from '../../core/types.ts';
import { diasporaIn, isPeaceful, PEACEFUL, peacefulOf } from '../../factions/diaspora/board.ts';
import { enclave, militantOptions, takeMilitant } from '../../factions/diaspora/enclaves.ts';
import {
  battleOptions,
  doesRule,
  drawCards,
  inClearing,
  mayChange,
  moveOptions,
  removePieces,
  takeBattle,
  takeMove,
} from '../../kit.ts';

const LAW = '16.2.2';
type Plan = {
  id: string;
  prompt: string;
  options(g: Game, seat: Seat, diaspora: Seat): Option[];
  take(c: Ctx, seat: Seat, diaspora: Seat, o: Option, param: Json | undefined): void;
};

/** A card that makes something happen with the Diaspora's pieces, as whoever crafts it chooses. */
function forced({ id, prompt, options, take }: Plan): EffectModule {
  const kind = `frogs.${id}`;
  const frame: FrameHandler = {
    enter(c, f) {
      const { seat } = f.data as { seat: Seat };
      const diaspora = diasporaIn(c);
      const choices = diaspora === null ? [] : options(c, seat, diaspora);
      if (choices.length === 0) return c.pop();
      c.ask({ seat, kind, lawRef: LAW, prompt, options: choices, unavailable: [] });
    },
    answer(c, _f, { seat }, o, param) {
      const diaspora = diasporaIn(c);
      if (diaspora !== null) take(c, seat, diaspora, o, param);
      c.pop();
    },
  };
  return { id, frames: { [kind]: frame }, craft: (c, { seat }) => c.push(kind, 'ask', { seat }) };
}

export const settlers = forced({
  id: 'settlers',
  prompt: 'Settlers: choose a move for the Diaspora.',
  options: (g, _seat, diaspora) => moveOptions(g, diaspora),
  take: (c, _seat, diaspora, o, param) => takeMove(c, diaspora, o, param),
});

export const agitators = forced({
  id: 'agitators',
  prompt: 'Agitators: choose where the Diaspora battles, and against whom.',
  options: (g, seat, diaspora) => battleOptions(g, diaspora, undefined, seat),
  take: (c, _seat, diaspora, o) => takeBattle(c, diaspora, o),
});

export const militias = forced({
  id: 'militias',
  prompt: 'Militias: turn a Peaceful enclave Militant, or place a Militant one where there is none.',
  options: (g, seat, diaspora) =>
    militantOptions(g, { seat: diaspora, who: seat, action: 'militia', where: () => true }),
  take: (c, _seat, diaspora, o) => takeMilitant(c, diaspora, o),
});

const ASSIMILATE = 'assimilationists';
/** Law 16.2.5 doesn't hold for this card. */
export const assimilationists = forced({
  id: ASSIMILATE,
  prompt: 'Assimilationists: choose a Peaceful enclave to remove. You draw a card, and so does the Diaspora.',
  options: (g, seat, diaspora) =>
    peacefulOf(g, diaspora)
      .filter((at) => doesRule(g, seat, at) && mayChange(g, seat, at))
      .map((at) => ({
        id: `assimilate:${at}`,
        action: 'assimilate',
        label: 'Remove this enclave',
        subject: enclave(diaspora, PEACEFUL),
        from: inClearing(at),
        to: { at: 'supply', seat: diaspora },
      })),
  take(c, seat, diaspora, o) {
    if (o.from?.at !== 'clearing' || !isPeaceful(c, diaspora, o.from.clearing)) return;
    const at = o.from.clearing;
    // First, so that the rule can see which card does it. What it sets off comes after the cards.
    removePieces(c, 'effect', [{ seat: diaspora, kind: 'token', name: PEACEFUL, count: 1, at, by: seat }]);
    drawCards(c, diaspora);
    drawCards(c, seat);
  },
});
