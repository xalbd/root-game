import { isInBoxes } from '../../content/expansions.ts';
import { quests } from '../../content/quests.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import { mapOf } from '../../rules/queries.ts';
import { fillRuins } from '../../rules/ruins.ts';
import { CHARACTERS, type Character, VAGABONDS } from './board.ts';
import { DECK, drawQuest, OPEN, OPEN_QUESTS, questsIn } from './quests.ts';
import { characterOf, record, rivalOf } from './state.ts';

/** Those that this game is played with. */
export const charactersIn = (g: Game): Character[] =>
  (Object.keys(CHARACTERS) as Character[]).filter((id) => isInBoxes(g.s.setup.boxes, 'characters', id));

/** Law 9.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat, beside } = f.data as { seat: Seat; beside?: string[] };
    // 19.8.2.3
    if (beside && characterOf(c, seat) === null)
      record(c, seat, { type: 'characterChosen', character: beside[0] as Character });
    if (characterOf(c, seat) === null) return askForCharacter(c, seat);
    c.ask({
      seat,
      kind: 'vagabond.forest',
      lawRef: '9.3.2',
      prompt: 'Choose the forest where you start.',
      options: mapOf(c).forests.map(({ id }) => ({
        id: `forest:${id}`,
        action: 'placePawn',
        label: 'Start',
        subject: { type: 'pawn', seat },
        to: { at: 'forest', forest: id },
      })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.action === 'chooseCharacter') {
      return record(c, seat, { type: 'characterChosen', character: o.id as Character });
    }
    if (o.to?.at !== 'forest') throw new Error(`${o.id} is not a forest`);
    c.pop();
    c.emit({ type: 'pawnPlaced', seat, at: o.to });
    const rival = rivalOf(c, seat);
    if (rival !== undefined && questsIn(c, rival, OPEN).length > 0) {
      record(c, seat, { type: 'questsShared', with: rival }); // 9.7.2
    } else {
      c.emit({ type: 'pileFilled', seat, pile: DECK, cards: c.shuffle(quests.map((q) => q.id)) });
      for (let i = 0; i < OPEN_QUESTS; i++) drawQuest(c, seat);
    }
    fillRuins(c, rival === undefined ? 1 : 2); // 9.3.4, 9.7.1
    takeStartingItems(c, seat);
  },
};

function askForCharacter(c: Ctx, seat: Seat) {
  const rival = rivalOf(c, seat);
  const taken = rival === undefined ? null : characterOf(c, rival);
  c.ask({
    seat,
    kind: 'vagabond.character',
    lawRef: '9.3.1',
    prompt: 'Choose your character. It decides your starting items and your special action.',
    options: charactersIn(c)
      .filter((id) => id !== taken)
      .map((id) => {
        const { name, items, brief } = CHARACTERS[id];
        return { id, action: 'chooseCharacter', label: `${name} (${brief}): ${items.join(', ')}` };
      }),
    unavailable: [],
  });
}

/** Law 9.3.5. Each finds its place by itself. */
function takeStartingItems(c: Ctx, seat: Seat) {
  const character = characterOf(c, seat);
  if (!character) throw new Error('no character has been chosen');
  const { items } = CHARACTERS[character];
  const start = seatOf(c, seat).faction === VAGABONDS[0] ? 'start' : 'start2';
  for (const [i, item] of items.entries()) {
    const piece = { id: items.indexOf(item) === i ? `${start}-${item}` : `${start}-${item}-2`, item };
    c.emit({ type: 'itemMoved', item: piece, from: { zone: 'box' }, to: { zone: 'seat', seat } });
  }
}
