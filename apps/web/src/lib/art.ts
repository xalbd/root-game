import {
  type CardId,
  type FactionId,
  type HirelingId,
  type Item,
  type LandmarkId,
  playsLike,
  rules,
} from '@root/engine';

/* Leder Games' own pictures, in public/art. See the README there. */

/** Copies of a card share a picture. Also for quests, and for Eyrie leaders and Vagabond characters by their id. */
export const cardArt = (id: CardId) => `/art/cards/${id.replace(/-\d+$/, '')}.webp`;
export const cardBackArt = '/art/cards/back.webp';
/** Frog cards have another back, so everybody can tell them apart (Law 16.2.2). */
export const frogBackArt = '/art/cards/back-frog.webp';
/** What the Pond lies on (Law 16.2.3). */
export const pondArt = '/art/cards/pond.webp';
/** The whole face of a building or token, for the `icon` of its look. */
export const printed = (piece: string) => ({ picture: `/art/pieces/${piece}.webp` });
export const itemArt = (item: Item) => `/art/items/${item}.webp`;
/** What a faction's board is printed on, for those with `hasBack`. */
export const backArt = (faction: FactionId) =>
  `/art/boards/${rules.factions[faction]?.automaton?.standsFor ?? playsLike(faction)}-back.webp`;
/** An animal of a faction, for before and after a game. */
export const portraitArt = (faction: FactionId) => `/art/figures/${playsLike(faction)}.webp`;
/** What is printed along the top of a faction's board, and only the animals in it. */
export const stripArt = (faction: FactionId) => `/art/boards/${playsLike(faction)}.webp`;
export const headsArt = (faction: FactionId) => `/art/boards/${playsLike(faction)}-heads.webp`;
/** What identifies the card of a landmark for `cardArt` and `reads`. */
export const landmarkCard = (id: LandmarkId): CardId => `landmark-${id}`;
/** The same for one side of a hireling card, which lies on its side. */
export const hirelingCard = (id: HirelingId): CardId => `hireling-${id}`;
/** The card of a Clockwork bot's difficulty, trait or character. */
export const botCard = (bot: FactionId, id: string): CardId => `${bot}-${id}`;
export const isWide = (id: CardId): boolean => id.startsWith('hireling-');
/** The card of a faction for the advanced setup (Law 19.8). */
export const setupCard = (id: FactionId): CardId => `setup-${playsLike(id)}`;
/** The box of the base game, or of an expansion. */
export const boxArt = (id: string) => `/art/boxes/${id}.webp`;
/** Its piece (Law 24). */
export const landmarkArt = (name: LandmarkId) => `/art/landmarks/${name}.webp`;
