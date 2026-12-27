import type { ClearingView, FactionId, PlayerView, Seat } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import type { FactionUi } from '../factions/types.ts';
import { briefOf } from '../hirelings/brief.ts';
import type { Thing } from './choose.ts';
import { controlText, isHireling } from './hirelings.ts';
import { count, itemsInText, join, type Names, upper } from './names.ts';
import { factionAt, seatsOf } from './seats.ts';

/** What there is to say about something on the map, for whoever points at it. */
export interface About {
  title: string;
  /** Whose it is. */
  owner?: string;
  text?: string;
  /** Where the Law says so, if it isn't on a card. */
  law?: string;
  /** Its picture. */
  piece?: { faction: FactionId; kind: 'building' | 'token'; name: string };
  figure?: FactionId;
}

/** "a sawmill" on its own: "Sawmill". */
const alone = (words: string) => upper(words.replace(/^(an?|the|1) /, ''));

function explained({ onMap = {}, pieces }: FactionUi, name: string) {
  const { sort } = pieces[name] ?? {};
  return onMap[name] ?? (sort && onMap[sort]) ?? onMap[name.split('-')[0] ?? ''];
}

function ruin({ ruinItems = 0, underRuin = [] }: ClearingView): string {
  const seen = underRuin.length > 0 ? ` You have seen ${join(itemsInText(underRuin))} there.` : '';
  return ruinItems > 0
    ? `Nothing can be built on it. It hides ${count(ruinItems, 'item')}, and goes away with the last one.${seen}`
    : 'Nothing can be built on it.';
}

/** Factions that rule in another way have a text of their own (`onMap.ruler`). */
const RULE = {
  text: 'Whoever has the most warriors and buildings in a clearing rules it, and nobody if there is a tie.',
  law: '2.5',
};

/** `thing` is a piece as `thingOf` names it, or one of the others that `about` marks on the map. */
export function aboutPiece(thing: Thing, view: PlayerView, names: Names): About | null {
  const [what, ...rest] = thing.split(':');
  const clearing = view.clearings.find((c) => c.id === rest[0]);
  switch (what) {
    case 'slot':
      return {
        title: 'Building slot',
        text: 'Room for one building. Without a free slot, nothing can be built in a clearing.',
        law: '2.2.3',
      };
    case 'ruin':
      return clearing ? { title: 'Ruin', text: ruin(clearing), law: '2.2.4' } : null;
    case 'ruler': {
      if (typeof clearing?.ruler !== 'number') return null;
      const { ruler, id } = clearing;
      const faction = factionAt(view, ruler);
      const { text, law } = factionUi(faction).onMap?.ruler ?? RULE;
      return {
        title: `${ruler === view.you ? 'You rule' : `${names.seat(ruler)} rules`} ${names.shortClearing(id)}`,
        figure: faction,
        text: `${text} Most players can only move out of or into a clearing they rule.`,
        law,
      };
    }
    case 'prisoner': {
      const seat = Number(rest[0]);
      const holder = seatsOf(view).find((x) => factionUi(factionAt(view, x)).roams);
      const held = holder === undefined ? undefined : factionUi(factionAt(view, holder)).onMap?.prisoner;
      return { title: 'Prisoner', ...ownedBy(seat), ...held };
    }
    case 'warrior':
    case 'pawn': {
      const seat = Number(rest[0]);
      const ui = factionUi(factionAt(view, seat));
      const hireling = isHireling(ui.id) && view.hirelings?.find((h) => h.seat === seat);
      if (hireling)
        return {
          title: ui.name,
          owner: controlText(hireling, names),
          figure: ui.id,
          ...textOf(briefOf(ui.id)),
        };
      return what === 'pawn' ? { title: 'Pawn', ...ownedBy(seat), ...ui.onMap?.pawn } : null;
    }
    case 'piece': {
      const [kind, name = '', owner] = rest;
      const seat = Number(owner);
      const faction = factionAt(view, seat);
      const ui = factionUi(faction);
      const { one = name, sort } = ui.pieces[name] ?? {};
      const title = alone(one);
      return {
        title: sort && !title.toLowerCase().includes(sort) ? `${title} (${sort})` : title,
        ...ownedBy(seat),
        ...(kind !== 'warrior' && {
          piece: { faction, kind: kind === 'building' ? 'building' : 'token', name },
        }),
        ...explained(ui, name),
      };
    }
    default:
      return null;
  }

  /** "Yours", "Ana (Marquise de Cat)", or only the faction if nobody has another name for it. */
  function ownedBy(seat: Seat): Pick<About, 'owner' | 'figure'> {
    const faction = factionAt(view, seat);
    if (seat === view.you) return { owner: 'Yours', figure: faction };
    const [name, called] = [names.seat(seat), factionUi(faction).name];
    return { owner: name.includes(called) ? name : `${name} (${called})`, figure: faction };
  }
}
const textOf = (text: string | undefined) => (text ? { text } : {});
