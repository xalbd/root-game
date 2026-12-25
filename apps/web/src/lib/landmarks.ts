import type { LandmarkId } from '@root/engine';

/** What each is good for, in our words: its card, which opens from the map, has the rule (Law 24). */
export const LANDMARK_BRIEFS: Record<LandmarkId, string> = {
  ferry:
    'Once a turn, whoever moves from its clearing can take it along the river, or across the lake. They draw a card.',
  tower: 'Rule its clearing at the end of your Evening to score 1 point.',
  lostcity: 'Its clearing is a fox, a mouse and a rabbit clearing at once.',
  treetop: 'Adds a building slot. Whoever removes an enemy building from it scores 1 more point.',
  blackmarket: 'With a piece there, once in your turn, swap a card for one that lies face down beside it.',
  legendaryforge:
    'With a piece there, you can craft the items on its card. Each draws you a card and scores 1 more point.',
  mousehold:
    'Also a mouse clearing. Warriors removed by a battle in another mouse clearing can be placed here.',
  foxburrow: 'Also a fox clearing. You can move between it and other fox clearings without a path.',
  rabbittown:
    'Also a rabbit clearing. Once in Daylight, spend a rabbit card to place a warrior there for each other rabbit clearing with your pieces. Then you must battle there.',
};
