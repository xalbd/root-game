import type { Explained } from '../types.ts';

const law = (rule: string) => `Rootbotics ${rule}`;

/** What the pieces of each bot do on the map: they are those of its faction, but follow other rules. */
export const onMap: Record<string, Record<string, Explained>> = {
  'clockwork-marquise': {
    keep: {
      text: 'Only the Mechanical Marquise can place pieces in this clearing. The others can still move in.',
      law: law('4.2.1'),
    },
    sawmill: {
      text: 'Scores every Evening when the order card is a fox, with the other sawmills on the map.',
      law: law('4.6.1'),
    },
    workshop: {
      text: 'Scores every Evening when the order card is a rabbit, with the other workshops on the map.',
      law: law('4.6.1'),
    },
    recruiter: {
      text: 'Scores every Evening when the order card is a mouse, with the other recruiters on the map.',
      law: law('4.6.1'),
    },
  },
  'clockwork-eyrie': {
    ruler: {
      text: 'Whoever has the most warriors and buildings in a clearing rules it. If the Electric Eyrie are tied for the most, they rule.',
      law: law('5.2.1'),
    },
    roost: {
      text: 'The more roosts are on the map, the more points the Electric Eyrie score every Evening.',
      law: law('5.6'),
    },
  },
  'clockwork-alliance': {
    sympathy: {
      text: 'Any person who moves warriors in here, or removes it, discards a matching card. Without one, the Alliance score 1 point. Other bots don’t have to. The Alliance can revolt here.',
      law: law('6.2.3'),
    },
    base: { text: 'Places 1 warrior here every Evening.', law: law('6.6.2') },
  },
  'clockwork-vagabot': {
    pawn: {
      text: 'It can’t be removed and doesn’t count for who rules. Hits damage the items of the Vagabot instead.',
      law: law('7.2.1'),
    },
  },
  'clockwork-duchy': {
    citadel: {
      text: 'Brings the Duchy 1 more warrior every Birdsong. If it is removed, their lowest swayed minister leaves.',
      law: law('10.4.3'),
    },
    market: {
      text: 'Scores 1 point every Evening. If it is removed, their lowest swayed minister leaves.',
      law: law('10.6.2'),
    },
    tunnel: {
      text: 'Links this clearing to the Burrow, so that warriors of the Duchy can move between them.',
      law: law('10.2.2'),
    },
  },
  'clockwork-corvid': {
    plot: {
      text: 'Face down, and nobody knows which one it is. Unless it is removed, it is flipped when the turn of the Corvids begins, and scores. Attacked here, the Corvids deal 1 more hit.',
      law: law('11.2.2'),
    },
    bomb: { text: 'When it is flipped, it removes every enemy piece in its clearing.', law: law('11.7.1') },
    snare: {
      text: 'While it is face up, enemies can neither place pieces in its clearing nor move out of it.',
      law: law('11.7.2'),
    },
    extortion: {
      text: 'When it is flipped, every player with pieces in its clearing discards a random card.',
      law: law('11.7.3'),
    },
    raid: {
      text: 'When it is removed, it places a warrior in each clearing next to it.',
      law: law('11.7.4'),
    },
  },
  'clockwork-cult': {
    ruler: {
      text: 'The Logical Lizards rule every clearing with a garden, whoever else is there. Anywhere else, whoever has the most warriors and buildings rules.',
      law: law('8.2.1'),
    },
    garden: {
      text: 'The Logical Lizards rule this clearing, whoever else is here. Their gardens score every Evening, those of one suit at a time.',
      law: law('8.2.1'),
    },
  },
  'clockwork-riverfolk': {
    post: {
      text: 'Whoever has pieces here can buy one more service from the Riverfolk each turn. If it is removed, it goes back to their board.',
      law: law('9.2.3'),
    },
  },
};
