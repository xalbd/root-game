import { quests } from '../../content/quests.ts';
import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { Item, ItemPiece, Seat } from '../../core/types.ts';
import { at, clearingsOf, mapOf } from '../../rules/queries.ts';
import { CHARACTERS, type Character } from './board.ts';
import { DECK, drawQuest, OPEN_QUESTS } from './quests.ts';
import { characterOf, record } from './state.ts';

const RUIN_ITEMS: Item[] = ['bag', 'boot', 'hammer', 'sword'];

/** Law 9.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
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
    c.emit({ type: 'pileFilled', seat, pile: DECK, cards: c.shuffle(quests.map((q) => q.id)) });
    for (let i = 0; i < OPEN_QUESTS; i++) drawQuest(c, seat);
    fillRuins(c);
    takeStartingItems(c, seat);
  },
};

function askForCharacter(c: Ctx, seat: Seat) {
  c.ask({
    seat,
    kind: 'vagabond.character',
    lawRef: '9.3.1',
    prompt: 'Choose your character. It decides your starting items and your special action.',
    options: Object.entries(CHARACTERS).map(([id, { name, items, brief }]) => ({
      id,
      action: 'chooseCharacter',
      label: `${name} (${brief}): ${items.join(', ')}`,
    })),
    unavailable: [],
  });
}

/** Law 9.3.4. */
function fillRuins(c: Ctx) {
  const ruins = clearingsOf(c).filter((x) => at(c, x).ruin);
  const items = c.shuffle(RUIN_ITEMS.map((item): ItemPiece => ({ id: `ruin-${item}`, item })));
  c.emit({ type: 'ruinsFilled', items: Object.fromEntries(ruins.map((x, i) => [x, items.slice(i, i + 1)])) });
}

/** Law 9.3.5. Each finds its place by itself. */
function takeStartingItems(c: Ctx, seat: Seat) {
  const character = characterOf(c, seat);
  if (!character) throw new Error('no character has been chosen');
  for (const item of CHARACTERS[character].items) {
    const piece = { id: `start-${item}`, item };
    c.emit({ type: 'itemMoved', item: piece, from: { zone: 'box' }, to: { zone: 'seat', seat } });
  }
}
