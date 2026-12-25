import { getCard } from '../content/index.ts';
import type { FrameHandler, Game } from '../core/module.ts';
import type { CardId, Seat } from '../core/types.ts';
import { battleOptions, moveOptions } from '../rules/actions.ts';
import { discard } from '../rules/cards.ts';
import { placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { seatOf } from '../rules/hooks.ts';
import { inClearing, payPieces, placePieces } from '../rules/pieces.ts';
import { canPlace, clearingsOf, inSupply, tokensAt } from '../rules/queries.ts';
import { dataOf, hireling, ownSeat, start, warriors } from './base.ts';
import { moveThenBattle, oneAtEach } from './frames.ts';

const LAW = '22.2';
const FOOTHOLD = 'foothold';
const CAMP = { [FOOTHOLD]: 1, warrior: 3 };
const footholds = (g: Game, seat: Seat) => clearingsOf(g).filter((at) => tokensAt(g, at, seat, FOOTHOLD) > 0);

type March = { seat: Seat };
const act: FrameHandler = {
  enter(c, f) {
    const { seat } = dataOf<March>(f);
    const held = footholds(c, seat);
    if (f.step === 'start') {
      if (inSupply(c, seat, FOOTHOLD) > 0) return c.goto('place');
      return c.ask({
        seat,
        kind: 'expedition.remove',
        lawRef: LAW,
        prompt: 'All footholds are on the map. Remove one, to place it somewhere else.',
        options: held.map((at) => ({
          id: `remove:${at}`,
          action: 'remove',
          label: 'Remove this foothold',
          subject: { type: 'piece', seat, kind: 'token', name: FOOTHOLD },
          from: inClearing(at),
          to: { at: 'supply', seat },
        })),
        unavailable: [],
      });
    }
    if (f.step === 'place') {
      c.goto('choose');
      return placeCamp(c, seat);
    }
    const canGrow = inSupply(c, seat, 'warrior') > 0 && held.some((at) => canPlace(c, seat, 'warrior', at));
    const canAct = moveOptions(c, seat).length + battleOptions(c, seat).length > 0;
    const options = [
      ...(canAct ? [start('march', 'Move, and then battle')] : []),
      ...(canGrow ? [start('grow', 'Place a warrior at each foothold')] : []),
    ];
    if (options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'expedition.act',
      lawRef: LAW,
      prompt: 'Move and battle with the Expedition, or place a warrior at each foothold?',
      options,
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (o.action === 'camp') {
      if (o.to?.at !== 'clearing') throw new Error(`${o.id} is nowhere`);
      placePieces(c, seat, FOOTHOLD, o.to.clearing);
      if (typeof param === 'number' && param > 0) placePieces(c, seat, 'warrior', o.to.clearing, param);
      return;
    }
    if (o.from?.at === 'clearing') {
      c.goto('place');
      return payPieces(c, [{ seat, kind: 'token', name: FOOTHOLD, count: 1, at: o.from.clearing }]);
    }
    c.pop();
    if (o.action === 'march') return moveThenBattle(c, seat);
    oneAtEach(c, seat, footholds(c, seat), 'Place 1 Expedition warrior at each foothold.');
  },
};
/** A foothold goes even without any warriors. */
function placeCamp(c: Parameters<FrameHandler['enter']>[0], seat: Seat) {
  const max = Math.min(CAMP.warrior, inSupply(c, seat, 'warrior'));
  const free = clearingsOf(c).filter(
    (at) => canPlace(c, seat, FOOTHOLD, at) && !footholds(c, seat).includes(at),
  );
  if (free.length === 0) return;
  c.ask({
    seat,
    kind: 'expedition.place',
    lawRef: LAW,
    prompt: `Place a foothold${max > 0 ? ' and up to 3 Expedition warriors' : ''} where there is no foothold.`,
    options: free.map((at) => ({
      id: `camp:${at}`,
      action: 'camp',
      label: 'Place a foothold here',
      subject: { type: 'piece', seat, kind: 'token', name: FOOTHOLD },
      from: { at: 'supply', seat },
      to: inClearing(at),
      ...(max > 0 && {
        param: { type: 'count' as const, min: 0, max: canPlace(c, seat, 'warrior', at) ? max : 0 },
      }),
    })),
    unavailable: [],
  });
}

export const expedition = hireling({
  id: 'expedition',
  pieces: { ...warriors(8), [FOOTHOLD]: { kind: 'token', count: 3 } },
  setup: 'expedition.setup',
  frames: {
    'expedition.setup': {
      enter(c, f) {
        const { seat, by } = dataOf<SettingUp>(f);
        c.pop();
        const prompt = 'Place a foothold and 3 Expedition warriors in any clearing.';
        const among = clearingsOf(c);
        placeAmong(c, { by, hireling: seat, group: CAMP, among, times: 1, lawRef: '19.6.3', prompt });
      },
    },
    'expedition.act': act,
  },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: () => [start('act', 'place a foothold, then act')],
        use: (c, self) => c.push('expedition.act', 'start', { seat: ownSeat(self) } satisfies March),
      },
    },
  ],
});

/** Cards with an item only lie in the play area while they are crafted, or because of the Artisans. */
const kept = (g: Game, seat: Seat): CardId[] =>
  seatOf(g, seat).play.filter((card) => getCard(card).kind === 'item');
type Keep = { seat: Seat; card: CardId };
export const artisans = hireling({
  id: 'artisans',
  frames: {
    'artisans.keep': {
      enter(c, f) {
        const { seat, card } = dataOf<Keep>(f);
        c.ask({
          seat,
          kind: 'artisans.keep',
          lawRef: LAW,
          prompt: `Mole Artisans: keep ${getCard(card).name} revealed? You take it back at the end of your Evening.`,
          options: [
            { id: 'keep', action: 'keep', label: 'Keep it', subject: { type: 'card', card } },
            { id: 'discard', action: 'discard', label: 'Discard it' },
          ],
          unavailable: [],
        });
      },
      answer(c, f, { seat }, o) {
        const { card } = dataOf<Keep>(f);
        c.pop();
        if (o.action === 'discard') discard(c, seat, card, { zone: 'play', seat });
      },
    },
    'artisans.back': {
      enter(c, f) {
        const { seat } = dataOf<{ seat: Seat }>(f);
        c.pop();
        for (const card of kept(c, seat))
          c.emit({ type: 'cardMoved', card, from: { zone: 'play', seat }, to: { zone: 'hand', seat } });
      },
    },
  },
  controls: [
    {
      insteadOfDiscarding: (_g, { seat }, card) => ({
        kind: 'artisans.keep',
        step: 'ask',
        data: { seat, card } satisfies Keep,
      }),
      onPhaseEnd: (g, { seat }, phase) =>
        phase === 'evening' && kept(g, seat).length > 0
          ? [
              {
                because: seat,
                kind: 'artisans.back',
                step: 'take',
                data: { seat },
                label: 'You take back what the Mole Artisans revealed',
                independent: true,
              },
            ]
          : [],
    },
  ],
});
