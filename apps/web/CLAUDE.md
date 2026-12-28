# Web client

React, Tailwind and an SVG board. The server's `PlayerView` is the only source of truth.

- Where discarded cards go depends on the factions (`discards` in `FactionUi`). Ask `lib/discards.ts`, never `to.zone === 'discard'`.
- A token with a hidden or turned side has a `face` in the view, drawn on the colour of its back (`tile`) while only its owner sees it. One that a choice is about is clicked itself (`ui/TokenAsked.tsx`).
- What a faction offers the others on its own board (`forOthers` in `FactionUi`, such as services) is clicked there, on the small board. A hand that lies
  open is `seat.hand`, and its cards can be answers too (`lib/onTable.ts`).
- **No rules here.** `lib/choose.ts` turns clicks on buttons, clearings and cards, and drops, into one of the options the engine
  offered. If something can't be done, show the engine's reason.
- Anything others see about a decision depends only on its public `kind`. A new kind needs words in its faction's
  `deciding`, or in `lib/waiting.ts` if it isn't about one faction. A bot that plays by its board says its next step instead (`next`).
- `lib/store.ts` holds the room and what is selected. `lib/details.ts` holds what is open to read. `lib/connection.ts`
  reconnects, and pings the server every 10 seconds: without a `pong` it reconnects, so tests that change messages pass it on. `lib/token.ts` keeps the player's token in this browser.
- Every player's key numbers stay visible on a desktop without clicking (`ui/SeatCard.tsx`, and `ui/OwnBoard.tsx` for
  your own). Cards, piles and more about a player open in `ui/Inspector.tsx`, beside the map. On a phone it is a sheet from
  below. On a desktop a click on a player also lays their faction board on the lower part of the map (`ui/TheirBoard.tsx`).
  It is drawn by the same `Board` as their own, inside `LookingOnly`: there `useAsked`, `useGrab` and `useDrop` give nothing.
  Name the parts of a board with `BoardPart`, not `section`. A part with buttons of
  its own has to ask `useLookingOnly` too.
- Nothing but the board lies on the map. The map as a table (`ui/MapTable.tsx`) is in the options, and a button for it comes up
  when the keyboard gets to the map.
- `ui/BattleTray.tsx` shows a battle, an ambush, who gets the higher roll, and how it went until the next thing happens (`lib/battle.ts`, from the log). For whoever has the next choice open, that takes only three lines, and hands they were shown one row: what is asked always comes first.
  `ui/Die.tsx` draws and rolls the dice, in rings of their players' colours. `ui/ThrownDice.tsx` puts the same two on
  the lower corners of the clearing, where nothing else lies.
  In a battle that asks you something, `Table` lowers the piles, and the log makes way unless a few whole lines of it fit, so that nothing beside the map
  scrolls. The result of the game does the same.
  `ui/HitPieces.tsx` makes the pieces that can take hits clickable. A crafted card shown as a `PlayedCard` is pressed to
  use it. A piece on the map that takes a card says so with `takesCardFor` in its `PieceLook`.
- The list of buttons (`ui/Actions.tsx`) is closed at first. `ui/Question.tsx` stands in for it, with buttons only for what
  `lib/onTable.ts` finds no place for. A new action that a board offers itself goes into its faction's `onBoard`.
  A question that comes after drawing cards goes into `afterDrawing`, or the board would promise the draw again.
  `lib/whereToClick.ts` says where on the table the answer is. What the choices before the game are about is in each
  faction's `setup`, and how to begin a first turn in its `firstTurn`. For the two turns after that, `soon` says what matters about an action. Until your first turn, `ui/YourFaction.tsx` has your faction's `basics` beside the map; it and the recap are both a `SideSheet`. When that column doesn't fit, `ui/useSqueeze.ts` marks it and `styles.css` takes away what matters least, in three levels: never cut off a question. In most windows (`useIsLow`) a shown hand is one row. The rules sheet (`ui/HowToPlay.tsx`) takes its words from `lib/basics.ts` and each faction's `basics`, and its points from each faction's `scores`. Hirelings and landmarks at the table have a line each there (`hirelings/brief.ts`, `lib/landmarks.ts`). `ui/reach.test.tsx` and one `ui/reach….test.tsx` per expansion play random games to find choices that can't be reached (`test/reach.tsx`). They take some minutes.
- On a phone, `ui/PhoneTabs.tsx` chooses which `data-part` is under the map (`styles.css`). The map keeps its full width above that, drawn as on a desktop. The bar on top is always as high there, so that the map stays in place. Faction boards keep the width of 52rem and scroll. `ui/useMapZoom.ts` enlarges it with two fingers and moves it with one that isn't on a piece, and `ui/MapPanel.tsx` brings whatever can be chosen into sight. While the list of choices is closed, `Actions` is brief there: places are chosen on the map only, and what isn't possible is left out.
- `src/art` has our own drawings for styles: the torn parchment of `.board-box` and of every sheet that lies on the table (`note`). The page uses the `.webp`, a lossless picture of the `.svg` at four times its size, because Safari is slow with the SVG: make it again after changing that. The painted bars of a turn and what the boards are printed on are Leder's, in `public/art`.
- A click on a player's board beside the map expands it (`SeatCard`): abilities, `more` from the `FactionUi`, card texts
  and scoring. `useTight` folds the others to two rows if there is no room, and with five opponents also those who don't fit. Buttons in it keep their own use. While a click on the boards is an
  answer (`playersAsked`, or an item to take), none is expanded.
- With one or two opponents, `useTight` marks their list `data-roomy` while more fits: `.if-roomy` then says what their
  abilities and crafted cards do.
- The map is drawn after the printed one (`ui/Scenery.tsx`, in an SVG of its own, or Safari draws every tree again with
  each change), with the items left to craft at its upper edge (`ui/MapItems.tsx`, large when pointed at; a narrow map has them beside it). Only pieces, suits and what can be done are in full colour: an empty building slot has a faint house, and grass and
  stones along a clearing's rim (`ui/Turf.tsx`) stay fainter than that. Boards with more room enlarge their track
  spaces with `--grow`, never with CSS `zoom`, which leaves rem as it is in Safari. To shrink a whole board, use `scale`. A `@container` keeps the `z-index` of what is in it to itself in some versions of Safari, so whatever reaches out of one, like a `Tip`, needs the container itself on top.
  `markerSpots` (`ui/scorePiles.ts`) places the markers on the score track.
- Official pictures are in `public/art`, and `lib/art.ts` finds them. The `icon` of a building or token is `printed('sawmill')`, a picture of its real face. Those of plots, relics, the mob, the tunnel and waystations are cut out, so that the colour of the token shows around them. The faction figures are traced into each `icons.ts`. Always have the same in words, for screen readers and in
  case a picture doesn't load.
- `ui/JustNow.tsx` tells whoever is waiting what was done last, with a picture of the card it was about and the points it scored. `Gain` in `ui/SeatCard.tsx` shows a change beside the score.
- In a battle, whoever waits has no line about waiting, except for screen readers: the log needs the room (`isLookingOn` in `ui/Table.tsx`).
- The log calls its reader "you" (`lib/you.ts`). A new sentence in the present tense needs its verb there.
- `lib/touched.ts` says to whom something was done. Those lines stand out for that player in the log and in "Just now" (`data-to-you`).
- `lib/lastDeed.ts` finds where the last action on the map was, and `ui/LastDeed.tsx` marks it for whoever is waiting, for as long as the newest lines are about it.
- An option's `note` says what sets it apart ("1 extra boot"). It is on its button, and `ui/NoteTags.tsx` writes it on the clearings while one is being chosen (`marksFor(…).notes`).
- `ui/Forest.tsx`: a forest is chosen anywhere between its paths, also across a river (Law 2.3). Pointing at its letter shows how far it goes. Tokens in it (`view.forests`) lie where its letter is, which then moves to their corner. Warriors there (`view.camps`) stand on a patch of earth (`ui/Camps.tsx`), for which `ui/campRoom.ts` finds the most room; prisoners lie down.
- `ui/Motions.tsx` draws pieces, and `ui/Flights.tsx` cards and items, on their way over a table that already shows the result. `lib/motion.ts` gets them from the
  log, from which the server has taken what this viewer may not know. Never fill in a hidden card from anywhere else.
- `lib/sounds.ts` says what an event sounds like, and when, to match `ui/Motions.tsx` and `ui/Flights.tsx`: change their times together. `lib/speaker.ts` plays it, and `ui/useSounds.ts` connects both to the table. A new event that can be seen should be heard there too. Recordings are in `public/sounds`.
- Points are always in or after the printed laurel wreath (`Laurel` and `LaurelIcon` in `ui/board/Laurel.tsx`), as on the cards.
- Factions and suits have a shape or icon as well as a colour. Everything works by keyboard.
- `ui/BoardHeads.tsx` puts Leder's strip with the animals along the top of a board (`BoardHeads`) or behind a faction's name (`BoardTitle`). A new faction needs both pictures in `public/art/boards`; without them nothing shows.
- `boardColor()` colours a faction board after the printed one, and sets `--on-board`: what can be read on it (dark on the Marquise's orange, white on the others).
  `e2e/tests/accessibility.spec.ts` scans every screen: add new ones to it.
- A piece on the map that a choice is about, such as an enemy building that makes way, gets a violet ring to click (`ui/PickPieces.tsx`), also in a forest, and when several are chosen together.
- Warriors with names (`champions` in `FactionUi`: the warlord, the Captains) stand on the first spots of their army (`standOf`) and are held apart from the others: `MovableChampion` in `ui/Movable.tsx`, `championThing` in `lib/choose.ts`. The number beside its goal is how many go along.
- Cards tucked behind a board, such as the Decree or the Retinue, are `TuckedCard`s (`ui/board/TuckedCard.tsx`).
- `ui/OwnCards.tsx` shows the hand and a faction's `secretPiles`, one at a time. What is asked about comes up by itself.
- `lib/replay.ts` looks back. `Table` then draws `past.view` and the log up to there, and `openDecision` gives nothing. Use the
  `log` that `Table` passes down, not the store's, for whatever belongs to the position on screen.
- `lib/nearWin.ts` says who may win soon: gold on their score and on the rims of the clearings that win it, which also have a star, a line on their board, and one at the start of your turn. Nothing else is gold.
- An item that is face down is a dark tile (`.item-down`), and a damaged one has a red mark in its corner.
- `ui/Hand.tsx` holds the cards as a fan (`fanned`), on a desktop only, in a strip as wide as the column above it (`.own-place`). Pointing at a card shows it large above the strip, almost at once.
- Your board gets the rest of that row. From 66rem on (`@container`), a leader or character card takes the whole height of a board, and pointing at it shows it large on every board. Place its parts with explicit rows and columns in both widths (never `row-span` together with `row-start`, which undo each other).
- **Whatever is printed on the real board stands on ours without pointing at anything** (`factions/printed.test.tsx`). The short words for an action or part are its `brief` in the faction's `explains.ts`: `BoardAction` shows it by itself, `PartText` for a part, `says` and `aside` for a `Phase`, `Ends` for drawing and keeping. Special abilities stand in the header (`abilities`), except those with `isOnBoard`. Tips hold only what the printed board leaves to the Law. A Clockwork bot's `turns.ts` has `tie` for what it does when several fit, and `others` for lines that belong to no step.
- After changing words on a board, look at it at 1440 by 900, 1280 by 720, 1100 by 760 and on a phone: a line more can push its last box out of sight.
- Clearings are called by their icon and number everywhere. Put any text that may name one through `ui/WithPlaces.tsx` (or `WithCards`), which keeps the words for screen readers and tests.
- On the map, a pawn is as large as a warrior and has a fixed spot in the same row (`standingIn` in `ui/boardGeometry.ts`). After changing a size or a clearing's position there, look at a full map: `boardGeometry.test.ts` only checks that nothing overlaps.
- `lib/recap.ts` sums up what the others did for the start of your turn. A faction's `notable` adds events of its own.
  Pointing at a line lights its clearings (`lib/pointedAt.ts`). It goes away once you act after your Birdsong. Until you act it stands in for the log and for a hand
  you were shown; a battle hides the hand, and the log where it has no room (`[data-part="log"]` in `styles.css`).
  `changesFor` there gives the tags on the map: pieces gained and lost in each clearing since your last turn.
- A card's name in the log leads to a picture, not to that copy of the card: `lib/cardsInText.ts` takes any copy.
- Violet (`--color-can`, `.can-rim`) marks what can be used now, and black what is chosen, on the boards and in the hand with a tick (`ChosenMark`). Never both on one thing. Nothing else is violet.
  Where the question is which warriors go, the edge is on them and their leaders and not on their clearings (`asksWhichWarriors` in `lib/drop.ts`), except on phones.
- `ui/SeatCard.tsx` is the small board of another player. Its first row is the same for everybody; a faction's `Strip` adds the rest.
  Numbers are large with an icon (`ui/Facts.tsx`), and the words are in the tooltip and for screen readers.
  When the boards don't fit, `ui/useTight.ts` shortens the names of crafted cards (or shows pictures, if there are many), then makes everything smaller.
- Say how many in words ("3 actions left", `ui/OnTrack.tsx`: "2 of 6"), not with a row of dots, which nobody could read.
- The bar on top asks the question. `ui/Question.tsx` beside the map starts with where to click.
- `ui/GameOver.tsx` has to fit beside the map with four players on a small laptop; `vagabond.spec.ts` checks it.
- `ui/boardGeometry.ts` lays out every map, on `mapFor(view.mapId, view.terrain)`. Rivers and lakes are in `ui/boardWater.ts`, what lies on only some maps in `ui/Ground.tsx`, `ui/Landmarks.tsx` and `ui/PathMarkers.tsx`, and what sets a map apart in `lib/maps.ts`. The Elder Treetop is drawn by `ui/Clearing.tsx`, because it surrounds a building slot.
- A hireling (Law 22) has a seat number of its own, but is not in `view.seats`: ask `lib/seats.ts` whose pieces they are. Its look is in `hirelings/`, `ui/Hirelings.tsx` has the row beside the map (a card that can do several things now has buttons instead, named in its `actions`), bandits stand on paths (`ui/PathMarkers.tsx`), and its cards lie on their side (`isWide`). Log sentences get "the Forest Patrol" from `addressing`, and `spoken` makes verbs and capitals fit. With more than four armies in a game, `lineUp` gives out the spots.
- `ui/boardGeometry.ts` decides where each army stands in a clearing and how large. `ui/Movable.tsx` draws its pile and number.
  Several tokens of a kind are one piece with a large number beside it (`TokenCount`). Albert found several pieces confusing.
  An army's number stands on its figures with a rim of their colour, clear of the tokens below, so that it isn't read as wood.
  On the table, warriors and pawns are the wooden pieces of `ui/Wooden.tsx`, traced from pictures of the real ones. The Vagabond's pawn is that of the character (`pawn` in `FactionUi`, `PawnNames`). They also stand on the start page (`ui/TitleScene.tsx`) and in the lobby. Beside names and in
  the log a player is their official figure (`ui/PlayerMark.tsx`).
- In a draft (Law 19.8), a seat without a faction is the faction `undrafted`, whose board shows the cards to choose from (`ui/DraftPool.tsx`). `view.draft` has what is left. How the factions are set up is chosen in `ui/SetupChoice.tsx`.
- A hand that was shown to you stays in sight until you close it or have had a whole turn since (`ui/ShownHands.tsx`). Cards that you saw leave it since are crossed out. It lies in the column with
  the log, because the map keeps its size.
- `index.html` says so and reloads the page for up to a minute and a half if a script or style is missing, which happens for a moment while a new version goes live.
- An open page looks for a new version every two minutes, when somebody comes back to it, and after a lost connection (`lib/newVersion.ts`), and reloads: old code may not understand a newer server. Connections can outlive an update.
- Never style `*`, or everything on the page, while something is held: with thousands of shapes on the map that stops the browser for a
  moment. `ui/HeldThing.tsx` captures the pointer instead, which also gives it its look.
- Holding something, by dragging or by a click, picks the same options as the buttons, so don't tie a choice to a button.
  `lib/drop.ts` says where something can go, from the options alone, `lib/drag.ts` follows the pointer, and
  `ui/OnTheSpot.tsx` asks what is still open, unless the map, the hand or the board can answer it, or only cards in sight have to be chosen. To make something draggable or a place to drop, spread
  `useGrab` or `useDrop` (`ui/useDrag.ts`) onto its element.
- Whatever is picked up on the map gets arrows to where it can go (`ui/MoveArrows.tsx`). All arrows on the map look alike (`ui/MapArrow.tsx`): violet for what can be done, black for
  what is chosen, and a player's colour with the number of warriors for what they did last. The place aimed at (`lib/aim.ts`)
  has a row of numbers beside it (`ui/Destination.tsx`, placed by `ui/besidePlace.ts`). What goes is read from under the
  pointer when it is let go, so a fast click never sends another number. A move begun with buttons, or the only one there is, is held too (`implied`).
  Enemies that what is held can battle have crossed swords (`FoeBadge` in `ui/Movable.tsx`, above all pieces). With a card or an item in hand they have only an edge, because it may be a gift.

## Adding a faction

Shared code never names a faction. It asks `factions/index.ts`, which lists one `FactionUi` per folder:

1. Make `factions/<id>/` with a `FactionUi` (see `factions/types.ts`): name, colour, figure, wooden piece, what its board is printed on (`hasBack` with a picture in `public/art/boards`, or a `motif`), pieces, words for its
   decisions and actions, `reveals` for the pile of cards that were only shown, `intoPile` for cards that aren't simply added to a pile, `kept` for warriors in the boxes of its board, `ownClearing` for one that lies off the map (`ui/OffMapClearing.tsx`, its place in `ui/boardGeometry.ts`), and `sentence` for its own log events. The order of `actions` is the order of the buttons.
2. Add a `Strip` for the panel that is always open, and `Details` for the rest. In the `Strip`, use `SupplyPiece` and
   `SupplyFact` for pieces in the supply, so that they can be dragged onto the map. Both read the summary type that the
   engine exports. A faction whose items are more than crafted ones sets `usesItems` and shows them with
   `ui/HeldItems.tsx`.
3. Add its id to `OFFERED_FACTIONS` in the engine, and to its box in `content/expansions.ts` (so with maps and characters; what is in no box counts as base game), and its reach to `reach.ts`. The lobby and the server follow. Add it to a table in the `ui/reach….test.tsx` of its expansion and its Law chapter to `lib/basics.test.ts`.

4. Add a `Board` for the player's own faction, 1090 by 272 pixels with its header (`--dock` in `styles.css`), and 52rem by 21.5rem where the window is narrow, on another player's board and on phones, from the parts in `ui/board/`: `Phase`, `BoardAction` for
   whatever is printed as an action (with `step` where the printed board numbers it, what it does goes into the faction's `explains.ts`), `BoardPiece`, `BoardItem` for the items a player holds, `TrackSpace`, `CraftedBox`,
   `PickCard` for leaders and the like, and `MoveOn` for ending things, in the part of
   the turn it ends. `Heading` names a part, and what the part is for goes into the faction's `parts`. What each piece does on the map goes into `onMap`. Follow
   `factions/marquise/Board.tsx`. Without one, the player gets the `Strip`. A card can be put on a `BoardAction`
   (`actionSpot` in `lib/drop.ts`).

A Clockwork bot is a `bot()` in `factions/clockwork/index.ts`: it takes the pieces and colours of the faction it stands for, and
has its own `State` for the board and `Small` for the panel. `turns.ts` says what it does, and its test compares that with the engine.
`ui/ClockworkChoice.tsx` is where the lobby adds them. While one of them is being read about, the map shows the priority markers. A pile
that others can buy from is its `market`.

## Easy to get wrong

- Whatever is on the map says what it does (`ui/AboutPiece.tsx`) when a mouse rests on it, or a finger: `{...about(thing)}` marks it, `lib/aboutPiece.ts` finds the words, and a faction's are in `onMap`, for everybody to read, so without "you". No `<title>` around it as well, or both show.
- Whatever shows a card or quest small gets `{...reads(card)}` (`ui/CardZoom.tsx`) instead of a `title`: pointing at it shows it
  whole.
- A click asks for confirmation only before a battle, or if `lib/warning.ts` has something to say: an option with
  `causesTurmoil`, a card given to another player, or whatever the faction's own `warning` finds, such as ending a turn
  with actions left. What a choice means that nobody can avoid goes into the faction's `meaning`, beside the question.
- A click on a thing before an action is chosen never acts at once, because nobody has said what they want to do. It only
  lifts it. The next click puts it down where it may go, or back.
  Where only one thing can be done with it, that is begun (`onlyUse` in `lib/choose.ts`), so the next question is asked. A card is read first.
- An option about another player asks for confirmation too, unless the faction lists its action as `undoable`.
- Three other players only just fit beside the map at 1440 by 900, so a line more in a `Strip` needs one less elsewhere.
- Anything with `sr-only` inside a list that scrolls needs a `relative` parent there, or the whole page grows.
- If all options are about one thing, `mainQuestion` skips the list of actions and asks directly. Ways out sit beside it.
  Reasons why other actions can't be done only prevent that when the answer isn't a place on the map.
- During setup the engine already says that the first seat has the turn. Use `isSettingUp`.
- The strip along the bottom has a fixed height, so that the map never moves. Long content scrolls inside it.
- The table is a grid in `styles.css`. Someone who only watches has no board or hand, so they get another one, without
  `data-seated`. On a phone, your own summary is among the others (`ui/useIsPhone.ts`).
- The board repeats some of the buttons in the actions panel. Tests find the panel's with `button()`, which leaves out
  whatever is in `data-board` or `data-on-the-spot`.
- Buttons outside the actions panel that change the question need `data-asks` around them, or keyboard users lose their place.
- `test/randomGame.ts` plays on by chance. `test/fixtures.ts` has `realGame` (Marquise and Eyrie, set up), `allianceGame` (those two and the
  Alliance, which goes first), `vagabondGame` (the same with the Vagabond) and `newGame` (simple factions that nobody is offered).
- The text is in Inter, shipped with the app. The table is laid out for its widths, so never rely on a font of the computer.
