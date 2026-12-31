# Root web app: implementation plan

Written 2026-12-21 and kept up to date since: **every pull request updates the parts it changes**.

## Where we are

Last updated 2026-12-31.

| Milestone | State |
|---|---|
| 0. Skeleton | **Done**, and live at <https://root-game.albertd.workers.dev/>. Processor time there is still to be measured |
| 1. Core | **Done** |
| 2. Marquise + Eyrie | **Done**: rules, card effects, lobby and screens |
| 3. Alliance | **Done**: rules and screens. Two or three players can play a whole game |
| 4. Vagabond | **Done**: rules and screens, with all twelve characters. **The full base game, for two to four players** |
| 5. Table feel | **Done**: official artwork, dragging, and pieces, cards and items that visibly move |
| 6. Polish | Recap, notifications, replay and an accessibility check done. The look and controls of the real game: all 6 steps below, the map drawn after the printed one with bare earth between its woods and the items left to craft at its upper edge, and a lobby and an ending that match. Play again with the same people. The faction boards have the torn parchment, painted bars, wreaths, step numbers (1st, 2nd) and special abilities of the printed ones, and say everything that is printed there without pointing at it, those of the Clockwork bots too. The other players' numbers are on small faction boards in their colours, and the shared cards and items lie on the table. A click on a player lays their faction board on the map to read. When the question is which player, a click on it answers that. Pointing at any small card or quest shows it whole, and pointing at a building, token, ruin, slot, pawn or ruler's shield on the map says what it does (on a phone, a tap or a finger that stays on it). Your leader or character card is as high as your board, and the hand is a narrow strip whose cards come up large. "How to play" is a one-page rules sheet for a first game, with a drawing for each rule (`ui/RulePicture.tsx`) and what each faction scores with. Every question says where on the table to answer it, when only one kind of action is possible the map shows at once where, a clearing that won't do says why, a choice that will cost a card for Outrage says so first, the Eyrie are told which later orders of the Decree aren't possible yet, a hand you were shown lies beside the map as cards, and the choices before the game say what they are about. While you wait, the map shows where the last action was, with an arrow that says how many warriors went where, and the panel says in large print what it was. On the map, what you can use has a violet edge and what you chose a black one, clearings are named by icon and number as everywhere else, warriors and the pawn stand as wooden figures of one size, up to three side by side and more in rows with their number, or as a pile where other armies leave no room, the ruler's colour goes round the clearing, and black tags show what changed since your last turn. A tick is on every piece that crafted this turn. The bar on top has the colour of whoever plays, and their small board lies further forward than the others. The first row is the same on every small board. On the score track, no marker lies over the figure of another, with six players on neighbouring spaces either. Everything about a battle, and all of the Vagabond's items, fit without scrolling at 1440 by 900. Until your first turn, how your faction scores and plays is beside the map. The list of choices is never cut off for anything else there, and the summary of the others' turns or the log fills what it leaves free. Whoever only watches has the faction board of the player whose turn it is below the map. |
| 7. Phones | Under way, since the owner asked on 2026-12-26. The map has the whole width of an upright phone and stays in place while the question below it changes. Two fingers or a button enlarge it, and one finger moves it. Places are chosen on the map instead of from a list. Your own faction board has a tab and can be played on, and a tap on a score opens the whole board of that player; both are wider than an upright phone and scroll. Every faction was looked at in an emulated iPhone 13. Warriors can be dragged with a finger, and a button at the start of your turn opens what the others did. To do: real phones |
| 8. Expansions | **Done.** The Lizard Cult, the Riverfolk Company, the Underground Duchy, the Corvid Conspiracy, the Lord of the Hundreds, the Keepers in Iron, the Twilight Council, the Lilypad Diaspora and the Knaves of the Deepwood can be played, which are all of the factions. So can all twelve Vagabond characters, and the maps Winter, Lake, Mountain, Marsh and Gorge, and the decks Exiles and Partisans and Squires and Disciples, which any player can choose in the lobby, as well as one or two of the nine landmarks, three hirelings, and the advanced setup. All eight Clockwork bots are in, too |

A table first chooses its edition in the lobby (`ui/EditionChoice.tsx`): the base game, which every room starts with, and any of the expansions Riverfolk, Underworld, Marauder and Homeland. It is then offered only their factions, maps, Vagabond characters and Clockwork bots (`EXPANSIONS` in `packages/engine/src/content/expansions.ts`). "Any faction" offers everything instead. Whoever loses a faction or the map with a box is told (`lib/edition.ts`). That makes thirteen factions, one seat for each, for two to six players. With five or six, the map has corners for only four of the factions that start in one (Law 5). The advanced setup (Law 19) has homelands instead: factions are chosen in the lobby or drafted after the start, and everybody keeps three of five cards. Two Vagabonds can play together (Law 9.7). The Knaves and the Vagabond can't be in the same game (Law 18.2.1). Bots can take any of them, and "Play against bots" on the start page fills a table with them, so that one person can practise alone. The Clockwork bots beside them are Leder's, with rules and boards of their own, four difficulties and their traits. While one plays, the bar at the top names its next step, and its board numbers them. They play neither with hirelings nor with the advanced setup. Milestone 6 goes on for desktops, and milestone 7 for phones.

**Not checked yet**

- Processor time per move on Cloudflare. On a development machine, a move with three players and a
  spectator took 1.2 ms (slowest 1 in 100: 3.6 ms). If the room had been asleep, it took 3.7 ms (8.0 ms), and about 1 in
  1,000 of those took 13 ms. This leaves out saving. Cloudflare's own figures are in its dashboard.
- A real screen reader. A browser test runs [axe](https://github.com/dequelabs/axe-core) on every screen, which finds
  missing names, bad contrast and the like, but not whether a turn makes sense by ear.
- Dragging with a finger on a real device. In an emulated one a browser test does it.
- How the sounds go together. They were chosen by name and by measuring them, and nobody has listened to a game yet.
- Safari itself and real phones. CI plays part of the browser tests in Firefox and in WebKit, which Safari is made of,
  but not on a Mac. All browser tests play in Chromium at 1440 by 900, and those in
  `phone.spec.ts` at the size of an iPhone 13, upright and on its side.
- Windows smaller than 1280 by 720. There, and at 1440 by 900, all small boards fit late in a game too, when everyone has
  crafted a lot (`e2e/tests/players.spec.ts`). Names of crafted cards are cut short first, then everything gets smaller. WebKit is only measured for the whole board of another player there.
- Larger screens than 1920 by 1080. The table is laid out for 1440 by 900. It grows with the screen, up to half as large
  again, and shrinks by up to a tenth.

## 1. Goal and scope

A private web app for playing Root online with friends. The server enforces the rules, and **every player's
state is readable at a glance at any moment**.

The end state should feel like playing on a real table: drag warriors between clearings, drag cards from hand to play
them. **Correct rules come first, visuals second**, so early milestones are plain but fully playable.

| In v1 | Later (design for it, don't build it) |
|---|---|
| Marquise, Eyrie, Alliance, Vagabond | Expansion factions (done, section 9) |
| Base 54-card deck, 15 quests, Autumn map, standard setup | Other maps (done), other decks (done), landmarks (done), hirelings (done), advanced setup (done) |
| 2-4 players, live or spread over days, with simple bots | 5-6 players (done) |
| Join by link, reconnect, undo, log, turn recap | Accounts, matchmaking, public release |

## 2. Decisions

| Area | Choice | Why |
|---|---|---|
| Rules engine | Our own, pure TypeScript, no I/O | Root's difficulty is off-turn interrupts and hidden information, which need custom code in any framework |
| Back end | Cloudflare Worker + one Durable Object per room (built-in SQLite, WebSockets) | A room is one single-threaded object with its own storage: no races, no separate database. It sleeps when idle, so long games cost almost nothing |
| Front end | React + Vite, SVG board, Tailwind | 12 clearings don't need canvas; SVG gives clickable, zoomable, accessible elements |
| Client state | Server's `PlayerView`, plus a small Zustand store for selection | One source of truth |
| Messages | JSON over WebSocket, validated with zod | Shared types end to end |
| Tests | Vitest, fast-check, Playwright | Section 8 |
| Tooling | Bun workspaces, Biome | Bun installs packages and runs scripts in one fast tool. Biome because typescript-eslint doesn't yet support TypeScript 7 |

**Rejected**

- **boardgame.io:** last npm release was in 2022. An open issue ([#1345](https://github.com/boardgameio/boardgame.io/issues/1345))
  reports that initial state reaches clients unredacted.
- **Colyseus:** healthy, but built for realtime sync. It gives no help with rules.
- **Supabase / Render free tiers:** pause or sleep when idle, which is bad for games spread over days.

**Main cost of this choice:** we write our own lobby, sync, log and undo, and we use a proprietary host.
Only `apps/server` knows about Cloudflare. The fallback is Node + `ws` + SQLite on a small VM.

## 3. Where the rules come from

| Need | Source | Use |
|---|---|---|
| Rules | [Law of Root PDF, Oct 13 2025](https://ledergames.com/cdn/shop/files/Root_Base_Law_Oct_2025.pdf) and [Leder's structured version](https://github.com/LederCards/rules) (`content/rules/root/en-US/p16`) | **Authority.** Pin this edition; cite rule numbers in code, tests and UI |
| Rulings | `faq.yml` beside it | Edge-case tests. Some of its rule references are out of date; the Law's numbering wins |
| Card costs, quests, maps, faction tracks | [haunt-roll-fail](https://github.com/haunt-roll-fail/haunt-roll-fail) (MIT), `root/*.scala` | The Law omits these. Transcribe to our own data files and credit it |
| Card names and text | [LederCards/cards](https://github.com/LederCards/cards) | Official wording. It has no costs or copy counts, and a few typos to fix |

Spot checks of the deck (5 cards) and quests (9 of 15) matched Leder's card images. Map paths agree across three
independent projects. On 2026-12-22 the owner compared the boards, characters, map, quests and card costs with a physical
copy. **Everything matched.**

**Not compared with a physical copy yet:** the points above the Lizard Cult's garden tracks (0, 2, 2, 3, 4, with an extra card from
the second garden), and of the Riverfolk Company the 2 points for every trade post and the service costs of 1 to 4, and of the
Underground Duchy what a building on the map brings: 1, 2 and 2 more warriors for the citadels, 1 more card for each market, that the Lord of
the Hundreds, the Keepers in Iron, the Lilypad Diaspora, the Twilight Council and the Knaves of the Deepwood set up last of these, in this order (letters J, K, L, M and N, worked out from the order of the others), and that each waystation on the map lets the Keepers draw 1 more card. The numbers are from haunt-roll-fail. Nor the slots, ruins and paths of the five newer maps: they are from haunt-roll-fail
and from Leder's pictures in "Learning to Play", and where each clearing lies is our own.
**A guess:** which spaces of the Council's Assemblies track let them draw a card. No picture shows them without tokens. We use the 2nd, 4th and 6th
(`CARD_SPACES` in `factions/council/board.ts`).

**Cards use the official text.** Where Leder Games has published artwork in its two repositories, we use it: cards, quests,
leaders, Vagabond characters, items and faction figures ([details](../apps/web/public/art/README.md)). The animals along the
top of the faction boards are from the headings of their booklet "Learning to Play". The back of the cards is from Leder's photo of the Marquise's board. The faces of buildings and tokens are from their printable boards and rulebooks, or from other fans' copies of the printed art where those are too small (`public/art/pieces`). The wooden warriors and pawns are traced from pictures of the real ones (sources in `public/art/README.md`). The map and suit icons are our own drawings. The artwork has no open licence, so
the game stays private, unofficial, free and out of search engines, credits it, and drops it if Leder Games asks.

### Our rulings

Where the Law leaves room, this is what the app does. Change one if you play it differently.

| About | Ruling |
|---|---|
| Marquise, extra actions (6.5) | Spending a bird card ends crafting, as the first action does |
| Field Hospitals (6.2.3) | With losses in several clearings, asks about the largest first. Also saves warriors the Marquise removes as a cost, as for Tax Collector |
| Eyrie, new roost (7.4.3) | "Fewest warriors" counts everyone's, the Eyrie's own too. With fewer than three warriors left, all of them are placed |
| Eyrie, certain turmoil (7.7) | Says what it costs and waits for one click, because a card such as Tax Collector can prevent it |
| Alliance, full stack (8.2.3.1) | Mobilizing is allowed and Outrage is still paid. Either way the card is discarded face up |
| Alliance, officers lost in Evening (8.6.1) | Operations already taken count against the new number of officers |
| Outrage, forced moves (8.2.6, 1.5.5) | The owner of the warriors pays, so the Alliance never does |
| Vagabond, refresh (9.4.1) | Damaged items can be flipped face up too, and stay damaged |
| Vagabond, moving with an ally (9.2.9.2.2, 9.4.2) | Also on a Slip between clearings, never into or out of a forest. The ally must be able to make the move by the usual rules |
| Vagabond, ally in battle (9.2.9.2.4) | Once all items are damaged, the ally's warriors must take the remaining hits. One ally may help against another |
| Vagabond, Aid and Steal (9.5.4, 9.5.9) | A coalition partner can be aided or robbed: the rules say "a player with faction pieces there", not "an enemy" |
| Ranger, Hideout (9.5.9) | With fewer than three damaged items, repairs them all |
| Lizard Cult, scoring with one garden (10.5.3) | Allowed for 0 points, because the card still joins the Lost Souls |
| Vagrant, Instigate (26.4.2) | Buildings and tokens that either side loses count as removed by the Vagrant, warriors don't, so nobody turns hostile for those |
| Arbiter, Protector (26.5.2) | The defender is asked together with the other effects before the roll. Exhausted swords count, damaged ones don't |
| Scoundrel, Scorched Earth (26.6.2) | The clearing is closed for the Scoundrel too, also for a Slip |
| Ronin, Swift Strike (26.9.2) | Once in each battle, as attacker or defender |
| Jailor, Coerce (26.12.2) | The card is chosen first, then the action it pays for, or a service of the Riverfolk. The point goes after that action. It doesn't interrupt in the middle of an action, which would change nothing |
| Two Vagabonds, exploring (9.7.3) | Whoever finds two items must take one if they can. If they know that they can't take what is left, they can't explore there. What somebody has seen under a ruin stays there after an undo. The map shows how many items each ruin still hides, and the log says when a ruin stays because the explorer already has that item |
| Clockwork bots, in general | Beside the factions of the first three expansions and Homeland too, though the Law of Rootbotics is older. Not with hirelings or the advanced setup, which it doesn't cover. Its cooperative variant isn't offered |
| Clockwork bots, order cards | A frog counts as a bird. Priorities on the Marsh and Gorge maps are ours, because these have none printed: the corners first, then the others, by number |
| Clockwork bots, no hand | A card stolen from one is discarded for the point it would have scored. Whoever has no hand is no target for taking cards |
| Clockwork bots, supply that runs out | Whatever is left is placed, by priority. The Nobility of the Electric Eyrie calls it turmoil only if a column can't place any warrior |
| Mechanical Marquise, moving (Rootbotics 4.5.4) | Warriors that have just arrived in a clearing stay there, also if its own turn to move comes later |
| Bots buying services (Rootbotics 9.7) | The Basic Services only. A Hand Card must bring an item that they can craft, Mercenaries come with battles of up to two own warriors and for a building that couldn't be placed otherwise |
| Bots and the plots of the Corvids (Rootbotics 11.8) | Whoever would set off a snare removes it, and scores for the token |
| Drillbit Duchy, ministers (Rootbotics 10.7) | The Law shows no suits for the last three. They go on as fox, rabbit, mouse. Each citadel on the map shows one Mole for recruiting. The Mayor (10.7.6) can take a warrior from the Burrow, which is a clearing that they rule |
| Drillbit Duchy, Investors | Outside of their own turn nothing is ordered, so they sway the first minister of a suit where a building was removed |
| Cogwheel Corvids, Bomb (Rootbotics 11.7.1) | With no plot left in their supply it stays. Extortion takes cards only from who has a hand |
| Logical Lizards, Birdsong (Rootbotics 8.4.2) | They stop after a round of the whole track in which nothing could be done, and keep those acolytes |
| Logical Lizards, Robot Revenge (Rootbotics 8.2.2) | Only outside of their own turn, as on their board and in the example. A bird card of a ritual is discarded, as in 8.5.2 but unlike the example |
| Riverfolk Robots, Payments (Rootbotics 9.2.3) | The Vagabond pays with warriors of the Robots. Their own warriors in the box count like those of a customer. Half of what a player has paid goes back for each trade post that they remove, as printed on the board |
| Automated Alliance, Crackdown (Rootbotics 6.2.4) | Nobody scores for the sympathy it loses, and nobody suffers Outrage |
| Vagabot, starting items (7.3) | Torch, boots, sword and tea for everyone, one less for the Tinker. Its character is dealt at random if nobody chose one. It is never in a game with a Vagabond or the Knaves (Law 18.2.1) |
| Vagabot, moving with too few items | Goes as far as they last. Without undamaged items it is defenseless |
| Vagabot, traits | Helper gives 1 more point and two cards for each item. With Questing it aids for one item only, and items on the Battle Track can't be damaged |
| Vagabot, characters | The Vagrant picks two others to fight. The Scoundrel leaves the item it needs least |
| Two Vagabonds, each other (9.2.9) | No relationship, but they can aid, attack and rob each other |
| Lizard Cult, setup (10.3.2) | Goes after the Vagabond, and starts in the corner across from whoever is on the map already |
| Riverfolk, two players' warriors as funds (11.5) | You choose the action first, then whose warriors pay for it. If only one player's can, nothing is asked |
| Riverfolk, no trade post on the map (11.4.2) | Funds score nothing |
| Riverfolk, buying (11.2.6) | At the very start of the buyer's Birdsong, before anything else. Services are bought one at a time, so a card can be looked at before the next |
| Duchy, the Burrow (12.2.2) | Counts as a clearing for Royal Claim, but not for Tax Collector, which speaks of the map |
| Duchy, digging with an empty Burrow (12.5.1.5) | Allowed: the tunnel is placed and nobody moves |
| Corvids, Exposure (13.2.4) | Offered beside whatever else can be done in a phase, up to the last question before drawing. It interrupts nothing (1.4.2). Turning back after choosing a plot to guess is free |
| Corvids, removed plots (13.2.2.1) | A face-down plot that is removed in any way but Exposure stays secret, except a raid, whose warriors give it away |
| Corvids, swapping (13.5.4) | Two face-up plots of the same kind can't be swapped, because it would do nothing |
| Hundreds, razing (14.4.1) | All mobs raze at once, before anything else happens |
| Hundreds, hits on the warlord (14.2.2) | The warlord is one of the warriors, and the player says when they take a hit. When hired warriors share the hits, the warlord is the last to go |
| Hundreds, moving the warlord | The warlord can go alone or with any number of warriors. On the map they stand on their own spot of the army and are picked up apart |
| Keepers, the order of a turn (15.4, 15.5) | Birdsong is one menu: whatever belongs to a later step ends those before it. Crafting ends with the first card of the Retinue that acts |
| Keepers, encamping (15.4.1) | "Once per clearing" counts by clearing, so a waystation that was decamped can encamp again elsewhere, but not in the same turn, because encamping comes first |
| Keepers, battle then delve (15.5.2.2) | With an enemy to battle in the clearing, a card can only battle there. What is offered afterwards is to delve or not |
| Keepers, losing a card (15.5.2.2.2) | A Faithful Retainer who would be discarded leaves the game. A dominance card goes beside the map, as from anywhere else |
| Keepers, Prized Trophies (15.2.5) | Whoever removed the relic chooses the forest. It stays turned over |
| Council, Governors (17.2.3) | "Except in battle" lasts as long as any battle. Outside of one, exposing a plot, exploring a ruin and spending wood there are not possible. Swapping two plots is, because neither is flipped or leaves the map |
| Council, entreating (17.2.4) | At the start of their turn, whoever has buildings or tokens where the Council governs is asked. Later it is among their actions. A Council without Loyalists to place gains one without being asked |
| Council, Peacekeepers (17.2.5) | Their warriors join by themselves. They count for the most hits the defender can roll |
| Council, banishing (17.6.1.1) | Only offered where the enemy has warriors who could go. Whoever may not leave, as in a snare, stays. Moving them into sympathetic clearings costs their owner Outrage |
| Council, empowering (17.6.1.3) | Without a real choice between the point and the Loyalists, it is not asked |
| Lake, the Ferry (25.3.5) | Offered apart from a move over the lake, for whoever can swim. Only the Ferry gives a card. The Vagabond and Captains need no rule for it, as for any move |
| Lake, forests (25.3.4) | Those on the shore are next to the two beside them, even with a clearing between |
| Mountain, opening a path (25.4.3) | Among the actions of Daylight, at any point of it, with a card of any suit |
| Marsh, water (25.5) | A flooded clearing links nothing by river, and the water beyond the edge of the map doesn't either |
| Marsh, flooding (25.5.1.1) | One clearing of each of the three colours, at random. The numbered ruins go to the two lowest numbers still dry. With five or more players, Mousehold, Foxburrow and Rabbittown lie in those three clearings instead, at random, and the other clearings get the suit markers |
| Exiles, Coffin Makers | Take every warrior removed from the map, also their owner's and those that are spent. What saves them comes first, such as Field Hospitals (Leder's FAQ). Warriors with names of their own go home instead, or they could not come back. All go home when the card leaves play |
| Exiles, False Orders | The enemy's own paths and whatever forbids them to leave count, rule doesn't. The warlord never goes, and Captains and the like go last. Whoever is moved pays for Outrage |
| Exiles, Eyrie Émigré | Comes after everything else in Birdsong. Without a possible move or battle, the card is discarded |
| Exiles, Informants | An ambush card replaces the whole draw of that Evening, however many cards it was |
| Exiles, League of Adventurous Mice | Needs a Crafted Items box, so the Vagabond and the Knaves get nothing from it (9.2.5, 18.2.2). The item stays exhausted until somebody takes it |
| Exiles, Master Engravers | The extra point counts for the Eyrie and the Hundreds too, whatever they score for the item itself (7.2.3, 14.2.3) |
| Exiles, Propaganda Bureau | Both steps must be possible (21.23), so not at the Keep and not without a warrior in the supply. Warriors with names can't be replaced |
| Exiles, Saboteurs | Not for dominance cards, which are activated and not crafted |
| Exiles, Tunnels | Rule is still needed. For those without crafting pieces on the map, it does nothing |
| Squires, start of Birdsong | Whoever has several such cards chooses their order. What a card says they must do can't be skipped, and is done at once if there is nothing to choose |
| Squires, Apprentice | Also items. Whoever has nothing to craft shows their hand to everyone, and keeps Apprentice |
| Squires, Brazen Demagogue | Activating needs no ten points and happens right then, after everything else in the Evening. The player goes on scoring and wins with 30 points or by dominance. The Vagabond can only take the card, since they could only form a coalition (9.2.8) |
| Squires, Friend cards | As Companions of the Diaspora, but once in every turn, also those of others |
| Squires, Hidden Warrens | Along no path, so what else forbids to leave or arrive still counts, such as a snare |
| Squires, Lookouts | Without a warrior in the supply, or where none can be placed, nothing happens and the card stays |
| Squires, Mice-in-a-Bush | Takes the place of an ambush card, so only one of them in a battle, and the attacker can foil it or ignore it like one |
| Squires, Shadow Council | "A player" can be its owner. Without a card that matches any possible battle, nothing happens and it stays. Whoever attacks scores and decides as in any battle |
| Squires, Silver-Tongue | "One effect" is the next thing the player chooses in the menu where they used it, until it is over, such as both moves of a March. Once each turn |
| Squires, Spy Network | They choose the crafted card first, then which card to give for it. It is shuffled into the deck even if there was nothing to take |
| Squires, Supply Train and Raiding Party | Only when the owner moves pieces of their own, in their own turn |
| Landmarks, placing (19.5.3) | The last player places the first one dealt, the player before them the second. One that fits nowhere on this map isn't dealt. If every place is next to another landmark, that no longer matters |
| Landmarks of the Lake and the Mountain | The Ferry and the Tower lie where the map says, unless they are dealt. Then the player who places them chooses |
| Landmarks that add a suit | The clearing keeps its own suit too. Every rule that asks for the suits of a clearing sees all of them, also when the Corvids or the Cult set up. Nothing covers an added suit |
| Lost City | A clearing of all three suits. The Alliance and the Cult choose which base or garden they build there |
| Hirelings, setup (19.6.3) | What a card says about setup is done by whoever sets it up, though nobody controls it yet. Factions don't start in the corner of the Furious Protector, and get no starting warrior there |
| Advanced setup, homelands (19.8.3) | Where the distance on the card can't be kept, only places as far away as possible are offered. If nowhere has room for all pieces, as many as fit are placed (1.5.4). The Marquise's three homelands hang together, chosen one at a time |
| Advanced setup, the draft (19.8.1, 19.8.2) | Two players draft militant factions only. The Vagabond and the Knaves are never both in the pool. Factions of the hirelings in play are left out |
| Playing by edition | Decks, landmarks and hirelings can be added to every edition, because they are also sold on their own. The characters of the Vagabond Pack come only with "Any faction". A room from before there were editions has everything |
| Advanced setup without the draft | The factions chosen in the lobby set up by the same cards and in the same order, the last player first. The Vagabond and the Knaves choose among all characters and Captains |
| Hirelings, colours | They have the colour of the faction they come from, which is never in the same game (19.6.5). The Prosperous Farmers have that of straw, because yellow is the Lizard Cult's |
| Last Dynasty and others that must act | What can't be done by the rules, such as a move without rule, is left out (1.5.5) |
| Riverfolk Flotilla | "May draw a card" is always done. On a map where no clearing at a river is on the edge, it starts in any clearing at a river |
| Popular Band | Whoever moved a piece into its clearing in this turn moves none out of it, whichever piece it was |
| Furious Protector | It removes a warrior without a name first. If it leaves too little room at the keep, the Marquise places fewer buildings (1.5.4) |
| Stoic Protector | Its controller's pieces can't be removed there by hits either, so whoever attacks beside it loses nothing. If they are the hired warriors of the Riverfolk, whoever hired them takes all of the hits |
| Spring Uprising | A hireling that battles them needs a card of its controller. Whoever is forced to battle them without a matching card doesn't battle |
| Rabbit Scouts, and cards from the hand in battle | The defender is asked even without a card that fits, so that nobody can tell |
| Struggling Farmers | Their former controller's rule is looked at after they have changed hands. "One of both" is placed where only one has room |
| Sunny Advocates | A player without a warrior to place replaces none, since both steps have to be possible (21.23). With too few for all clearings, they choose which come first |
| "A warrior at each" Bandit, farm or vault | Counts pieces, not clearings, so two in one clearing bring two |
| Frog Tinkers | Their card pays along with the player's own crafting pieces, not with those of a card or of another hireling |
| Mole Artisans | The revealed card lies with the crafted ones, but does nothing there and can't be taken |
| Highway Bandits | An army that passes one loses one of the pieces that moved, chosen by whoever moved it. Other pawns lose nothing, because they can't be removed. The Ferry goes along no path |
| Exile | Hits exhaust its items, and once none is ready they remove them. It battles from its forest, and nobody can battle it there. The items are ready again as soon as its controller stops |
| Brigand | An item from a ruin scores nothing. The Lord of the Hundreds puts it into the Hoard (14.2.4), whose items can't be exhausted for a card |
| Warm Sun Prophets | The controller chooses for the player who is forced, but that player battles: they score and may be ambushed |
| Elder Treetop | Buildings fill its slot last. An enemy who removes one of several like buildings takes the one in the Treetop. One extra point for it, to whoever scores for the removal |
| Black Market | The three cards have fixed places. Whoever left a card there still sees it, nobody else does, and the log doesn't name it. Once per turn, in any phase of one's own turn |
| Legendary Forge | Holds all items of its two or three kinds, on every map. Whoever crafts one of them needs a piece there, and what puts an item back puts it on the card |
| Mousehold | The same warriors come back only once, at the keep or at Mousehold, as their owner chooses. Warriors of a defending Cult become Acolytes instead |
| Rabbittown | Can be used for the battle alone, or for the warriors alone when there is nobody to battle |
| Diaspora, frog cards (16.2.2) | Their back is different, as in Leder's booklet, so everybody sees how many a hand holds and whether one is on top of the deck. Each of the three Laborers is a card of its own |
| Diaspora, drawing (16.2.3.1) | Whoever draws several cards at once chooses for the first of them. Cards drawn one after the other, as for each reconciled enclave, are asked about each time |
| Diaspora, Companions | A frog card counts as another suit whenever it is spent or revealed, and Companions are discarded for it. Not for a card that is given to somebody, as for Aid, Outrage or Negotiations |
| Diaspora, Negotiations (16.2.6) | If a hireling that nobody controls rules there, nobody gets a card, as for Reconcile |
| Diaspora, Stewards | The card from the Pond is crafted for nothing. One that can't be crafted, such as an ambush, stays in the hand |
| Diaspora, forced cards | Settlers, Agitators, Militias and Assimilationists do nothing if there is nothing to choose. Otherwise whoever crafts them has to choose |
| Diaspora, Retaliate (16.6.1) | Asked again after each battle. An enclave without a warrior of theirs can't battle (4.3) |
| Diaspora, Fears Come to Pass (16.2.5) | Also when the attack removed the enclave itself. Not when the Diaspora attacks |
| Knaves, moving (18.2.4) | A Captain or Skunks need no rule to go into, out of or between forests. One Captain at a time leads any number of Skunks, also when a card such as Cobbler lets them move |
| Knaves, prisoners (18.2.6) | A warrior who may not leave the clearing, as in a snare, can't be taken, and the warlord never is. The Knaves still take one if their Captain fell to an ambush in that battle |
| Knaves, Skirmish and the Ronin's Assault | Only toward a clearing with an enemy to battle |
| Knaves, Filch (18.5.1.3) | Takes an item only from an enemy in the Captain's clearing, as the Law says. The Learn to Play booklet also allows forests |
| Knaves, wooden pieces | Nine of the twelve Captains borrow the Vagabond's pawns, most of them of other wood. Ours have the same shapes and faces, but are all black, so that everyone sees whose they are |
| Council, returning Loyalists (17.2.1) | Only offered in Birdsong, once no other warrior is left to recruit |
| Better Burrow Bank | You draw first, then choose which enemy draws |
| Brutal Tactics | The defender scores before the hits land, and can win by it |
| Codebreakers | Can look at a coalition partner's hand: the card says "another player" |
| Effects and actions that would do nothing | Not offered, for example Armorers when no hits were rolled |

## 4. Architecture

```
apps/web          React client: board, player panels, prompts, log
apps/server       Worker (create/join, the page for every room) + GameRoom Durable Object (sockets, storage)
packages/protocol zod message schemas
packages/arena    bots against bots of another commit
packages/engine   pure rules
  core/           state, frames, events, RNG
  rules/          move, battle, craft, rule, scoring, dominance
  factions/       one folder per faction
  effects/        craftable card effects
  content/        cards, quests, maps (data)
e2e               whole games in real browsers
```

Each of these folders has a `CLAUDE.md` with what to know before changing it.

```
client --intent--> GameRoom --step()--> engine --> new state + events
                      | save, then for each viewer: viewFor() + redactEvent()
client <--view + events--
```

### 4.1 Decisions, not "whose turn"

The engine always holds a list of **pending decisions**, each owned by a seat. That seat is often not the active
player: ambush, Field Hospitals, Outrage, choosing casualties. Rules in progress sit on a **stack of plain-JSON
frames**, so a game can be saved mid-battle and resumed days later. Several seats can decide at once: each answer goes
to the frame that asked, even if another answer has put new frames on top of it.

```ts
interface GameState {                  // abridged
  schema: number; rulesVersion: string;
  setup: { map: string; deck: string; factions: FactionId[]; targetScore: number };
  seats: SeatState[];                  // score, supply, items, play area, piles, and the faction's own state
  board: Record<ClearingId, ClearingState>;
  rng: RngState;                       // never leaves the server
  turn: { seat: Seat; phase: Phase; used: string[] };
  stack: Frame[];                      // rules in progress, each with an id of its own
  pending: PendingDecision[];          // who must act, and on what
  winners: Seat[];
}
interface Decision {
  id: string; seat: Seat; kind: string; lawRef: string; prompt: string;
  options: Option[];                   // legal choices, some with one parameter
  unavailable: { action: string; reason: string; lawRef: string }[];
}
type Param =                           // closed set, one shared validator
  | { type: 'count'; min: number; max: number }              // move 1-4 warriors
  | { type: 'subset'; size: number; of: string[] }           // damage 3 of these items
  | { type: 'allocate'; total: number; max: Record<string, number> }; // wood from several clearings
interface Intent {                     // anything more complex becomes a follow-up decision
  decisionId: string;                  // never reused, which stops double clicks and stale tabs
  optionId: string; param?: Json;
}
step(state, version, seat, intent): { state, events } | { error }
viewFor(state, seat | null): PlayerView
redactEvent(event, seat | null): PublicEvent
```

The same options drive highlighting, validation and test bots. The client never re-implements a rule.

Rules the engine core must get right from the start:

- **Trigger order.** Removals happen as one batch, then triggers queue up. In battle the side taking hits orders its own
  (Law 4.3.6); otherwise the turn player does (1.1.3). Field Hospitals resolves before an ambush checks whether any
  attackers remain (FAQ).
- **Winning is immediate.** Check for 30 VP on every score (3.1). The result is a list of winners, because of coalitions.
- **Forced turmoil.** The Eyrie may resolve a column's cards in any order (7.5.2), so a card that can't be completed is
  still a legal choice, flagged `causesTurmoil` and confirmed. It is done as far as possible first.
- **Actor and owner differ.** A Vagabond can force allied warriors to move, so moves and removals record both. "Enemy" is
  a query, since coalition partners aren't enemies (21.8).
- **Shared windows.** Every faction's turn offers start- and end-of-phase effects and shared Daylight actions: crafted
  cards, and taking an available dominance card (3.3.4).

### 4.2 Hidden information

- `viewFor` is an **allow-list**: a field nobody declared public is not sent. Events are redacted too.
- Hidden: hands, supporter contents, deck order, ruin contents, RNG state. A card passed face down shows only to
  giver and receiver. Outrage can reveal a hand to the Alliance only.
- `options`, `unavailable` and rejection reasons go **only to the seat deciding**. Others see who is deciding, and what
  kind of decision it is.
- Panels and alerts are computed from the spectator view, never from the full state, so they can't leak.
- **No tells.** A defender with any cards in hand is always asked about an ambush, whether or not they hold one. The
  same goes for the attacker's chance to foil it, and for Field Hospitals while the keep stands. Others always see the
  same "waiting" text. A decline in advance (`declineAt` in `room.ts`) answers after 2 to 8
  seconds, even while the room sleeps. Setting it sends nothing at all to anyone else.
  Alone among bots there is nobody to mislead, so a question with no answer but no goes away after 1.5 seconds.

### 4.3 Undo and saves

- Undo is free back to the last barrier. A barrier is **new information, or another seat's answer**: dice, draws,
  looking at a hand, random takes, ruins, new quests, what another player's supporters lose with a base.
  Spending or crafting your own card isn't one.
- Past a barrier, the other players must agree, and the request expires if they don't answer. An agreed undo **reseeds**
  the dice and reshuffles any deck cards that were seen, so nobody can use what they learned. It is logged.
  The request names the action, taken from the log, so everyone sees only what their own log says.
- The version number keeps rising through an undo, and decision ids are never reused.
- Snapshots are authoritative; events feed the log and recap. Every position is kept as long as the room (at most 18 KB
  each, 8 MB for a very long game), except those an undo took back. Only the latest 40 are loaded, for undo.
- **Replay** sends one old position at a time, through the same `viewFor` as the present, for the seat that asks. So it
  shows what that player could see then, and nothing that came out later. Nobody else is told. Games from before this was
  added start at the oldest position that was still there. Saves carry `schema` and `rulesVersion`. A game
  that can't be migrated after a rules change becomes view-only.

### 4.4 Extending it

A faction is one folder implementing `FactionModule`: setup, turn frames, rule hooks, visibility and a summary panel.
Shared code never says `if faction === ...`. [ENGINE.md](ENGINE.md) is the guide for module authors.

| Build now | Wait for an expansion |
|---|---|
| Computed queries: `ruler`, `isEnemy`, `suits` (a set), `adjacent`, `canMove`, `canPlace`, `canRemove`, `maxHits`, `extraHits`, `canCraft` | Hooks no base faction or card uses |
| `piecesRemoved` as a batch: remove everything, then trigger (Law 1.5.4) | A card-effect language or plugin loader |
| Per-field visibility; map, deck and factions as separate data | Second map or deck, draft, 5-6 player layout |

These hold up against the expansions: Lizard Cult changes who rules, Riverfolk play an open hand and hire out warriors, Diaspora changes a
clearing's suit, Corvids hide pieces on the map, Keepers have pieces in the forests, the Council forbids changes in a clearing, the Diaspora adds a suit to clearings and cards, and a second discard pile, and the Knaves have warriors in the forests.

## 5. Showing everyone's state

A common complaint about the official app is that you can't see everyone's faction board at a glance. This is where we
do better.

```
+----------------------------------------------------+---------------+
| Whose turn, what they can do now, the three phases | deck, discard,|
+--------------+-------------------------------------+ dominance     |
| The others,  |                                     | items left    |
| in turn      |                 MAP                 +---------------+
| order after  |                                     | actions (until|
| you          |                                     | step 6), log  |
|              | 0 1 2 3 ...  score track  ...    30 | Undo  Options |
+--------------+---------+---------------------------+---------------+
| YOUR FACTION BOARD                  | YOUR HAND                    |
+--------------------------------------------------------------------+
```

**Always visible for everyone:** score or dominance goal, hand count, crafting power by suit, clearings ruled,
crafted effects, plus a strip designed for each faction:

| Faction | Strip | One click for more |
|---|---|---|
| Marquise | Building tracks, wood on map, warriors left, keep. Your own is a whole board | Next cost and VP, wood by clearing |
| Eyrie | Decree as a 4-column by suit grid, leader, roosts. Your own is a whole board | Actual cards, turmoil cost, leaders left |
| Alliance | Supporter count, officers, bases, sympathy. Your own is a whole board | Track costs, sympathetic clearings with an unbuilt base |
| Vagabond | Items ready / exhausted / damaged, relationships, location. Your own is a whole board | Each item, quests, aid progress |
| Lizard Cult | Gardens and points by suit, Outcast, acolytes, what the Lost Souls make the next Outcast. Your own is a whole board. The Lost Souls lie beside the discard pile | Costs, where the gardens are, the cards |
| Riverfolk Company | What each service costs, who has one now, the open hand, funds by owner, trade posts left. A buyer clicks what they want right there. Your own is a whole board | What each service does, how many each player can buy, Payments, Committed, where the trade posts are |
| Underground Duchy | Swayed ministers by name and which of them have acted, crowns left, buildings and tunnels, who would leave next. The Burrow lies beside the map for everyone. Your own is a whole board | What each minister does, crowns, where the buildings are |
| Corvid Conspiracy | Plots face down and face up by kind, what the next flip scores, cards drawn. On the map only their owner sees what lies face down, on the dark back of the token. Your own is a whole board | Where the plots are, what each does |
| Lord of the Hundreds | Mood, command and prowess with the items behind them, clearings oppressed and what they would score, cards drawn. The warlord carries a flag on the map. Your own is a whole board | What the mood does, the Hoard, which clearings are oppressed |
| Keepers in Iron | The suits in each column of the Retinue and which one acts now, relics recovered by type, cards drawn. The relics lie in the forests, with their value once it is known. Your own is a whole board | The cards in the Retinue, where the waystations are, what the relics that nobody has turned over can still be worth |
| Lilypad Diaspora | Peaceful and Militant enclaves on the map, cards drawn, and what a card of each suit would score. Your own is a whole board. Clearings show their other suit beside their name, and the Pond lies beside the deck | Where the enclaves are, and when they turn |
| Knaves of the Deepwood | Who acts, who still can and who has acted, the items ready and used, prisoners, acclaim, and what the next Evening scores. Captains and Skunks camp in the forests on the map, with prisoners lying beside them. Your own is a whole board | What each Captain does, where they are, where the prisoners are |
| Twilight Council | Closed and governing assemblies on the map, what they would score, cards drawn, Loyalists, and the cards revealed this turn. Your own is a whole board | Where the assemblies are, what governing does, how the Evening scores |

- Panels never collapse on desktop. Details open beside the
  map, never over it. On a phone the scores, the map and one of the other parts share the screen,
  chosen with tabs. An enlarged map moves by itself to what can be chosen. Pressing the open tab again folds it away.
- Alerts state facts, not advice: "Eyrie: no legal target for Move (Fox)", "rules 2 of 3 Fox clearings".
- Pick an action to see legal pieces, or a piece to see legal actions. Disabled actions say why, with the rule number.
  Pointing at any action or heading on a faction board says what it does or is for, also on somebody else's.
- Gold means that somebody may win soon: their score, a line at the start of your turn, and the rims of the
  clearings that win it by dominance, which also have a star.
- Before an attack, the attacker reads how many hits each side can deal, who gets the higher roll, which crafted cards
  or allies may change it, and what an ambush would do. It never hints whether one is held.
- Whoever moves warriors reads beforehand who will rule both clearings, for the number that goes.
- A red mark is on every order in a Decree that can't be carried out as things stand. While a card is being added, each
  column says whether that order is possible now.
- When your turn begins, a recap says what you lost, and what was done to you, and then what each of the others scored for, did, gave and took, in the order of their turns. Pointing at
  a line of it lights its clearings on the map. Until you act, it stands in for the log. Tags on the map count every piece
  gained and lost there. The log can also be cut
  down to the same time.
- Pieces, cards, dice and battles can be heard, points are plucked notes, and a short tune says that it's your turn. A
  button beside Options turns the sound off. Sounds come from the log, as the moving pieces do, so they tell nobody more than the screen. A hidden card sounds like any
  other. They are on at first, but browsers allow them only after the first click. Out of sight, only what calls the
  player is played: their turn, a question, and the end. The recordings are
  [Kenney's](../apps/web/public/sounds/README.md), in the public domain.
- Whoever wants it gets a notification from the browser when they have to decide and the tab is in the background. It works
  only while the tab is open.
- One colour means one thing: violet is what can be used now, black what is chosen. On the map there is always white beside
  the violet, which would be lost in the green.
- Factions and suits always have a shape or icon as well as a colour.
- The map is our own drawing after the printed Autumn map: inked pines on brown earth, white pebble paths, a teal river that ends in the water at the lower left, and clearings among trees in the colour
  of their suit. Suit colours are those of the official cards: red foxes, yellow rabbits, orange mice.

### Towards a real table

Every option names the piece or card it uses, where it starts and where it can go. So click-to-choose and
drag-and-drop are two ways to pick the **same option**, without touching the rules:

- Lift a warrior, pawn or card, or a piece from your own panel, by dragging it or with a click, and the places where it
  can go light up. Put it down there to choose. Over a lit place, a tag says what will happen. Anywhere else, or with Esc,
  it goes back. Nobody else can tell that something is being held.
- Drop warriors on an enemy in the same clearing, or on that player's panel, to battle.
- Drop a card on your own panel to craft it, on a column of the Decree, on a clearing, on the discard pile or on another
  player.
- From the map, an arrow leads to every place where a lifted army or pawn can go. Into a forest there is only the
  violet letter where an arrow would cover a sign. Point at one, and a row of numbers beside
  that place says how many go and stay, and who will rule then. Only a number sends an army, never the drop itself:
  dropped on the place, or after a click on it, they stand there with "How many go?" until one is clicked, or Escape puts them back. A lone warrior
  goes at once. The mouse wheel, the arrow keys, + and - and digits choose the number too, and a drag can end on one. Crossed
  swords are on every enemy that it can battle instead, and a click on them does that.
- If something is still open, such as what a drop means, or whether to battle, the question appears where you put it
  down. The list of all choices always works too, for keyboards, screen readers and anyone stuck.
- Not by dragging: what a click on one button does (ending a turn, using a crafted card), quests. On a touch screen, cards can't be dragged, because fingers scroll the hand.
- Cards, and pieces that move, arrive or are removed, are shown on their way, from the events in the log. The table below
  already shows the result, so nobody waits for it. There is none of it for people who ask their device for less motion,
  for whoever dragged the piece or card themselves, or after several actions were missed. A card that the log hides from
  someone shows them its back.

**The end goal is that it looks like playing the board game on a website**, with the clarity only a website can give. The
steps, each playable by itself:

1. **Done.** Clicking lifts things as dragging does, with the tag and the number held.
2. **Done.** The table: your own faction board and your hand of whole cards below the map, the other players as summaries on
   the left, the score track along the map, real piles for the deck, the discards and dominance cards.
3. **Done.** The Marquise's board, where the printed phases, tracks and spaces are what you click. Pointing at an action that
   can't be done says why. While something is chosen or held, rings mark the wood it takes and the tag says what it scores.
4. **Done.** The boards of the Eyrie, the Alliance and the Vagabond. The Vagabond lifts an item and puts it down where they
   use it: a boot on a clearing, a torch on a ruin, a hammer on a damaged item.
5. **Done.** A tray beside the map for battles: both sides, the most each can roll, twelve-sided dice that roll there and on the map, in their players' colours, the pieces lost, why the hits are what they are,
   the four steps, an ambush and what was lost until something else happens. You answer on the table: an ambush goes into the
   tray, hits are taken by clicking your pieces or items, a crafted card is used by clicking it, a card for Field
   Hospitals goes on the keep, and an item taken for an Aid is clicked in the other player's panel.
6. **Done.** The list of buttons, "All choices", is closed until you ask for it, and stays as you leave it. The panel then says
   what is asked, with buttons only for what has no place on the table, such as the order of effects. Random games check
   that every kind of choice can be made without the list, by keyboard. In a player's first turn, the panel also says how to begin with their faction.

## 6. Joining

Create a room, get a link. Pressing **Join** claims a seat (just opening the link doesn't, or chat link previews would
take seats) and gives a secret personal link that restores that seat on any device. No accounts. An optional Discord
webhook can announce turns, worded the same for every kind of decision.

A browser that has the player's token reconnects by itself. **If the token is gone**, open the room link and pick a player
who is away. One other player has to confirm who it is, because whoever rejoins sees that hand. Then:

- The new token replaces the old one, which stops working, and the log says who confirmed it. Until then the new token
  shows no more than a spectator sees.
- The request is withdrawn if the player comes back with their old token first, and expires after 24 hours. At most four
  are open in a room.
- Someone who rejoins can't answer requests that were already open, since those may be their own.
- **Not prevented:** a player can open a second browser, ask to rejoin as an opponent who is away, and say yes themselves.
  The log line gives them away. If every player has lost their token, nobody is left to confirm.

Seating and first player are randomised at the start (5.1.1). The lobby warns when the chosen factions fall below the
recommended reach (5.2.1). With two players, that means Marquise and Eyrie are the only recommended base pairing.

### Deployment

Cloudflare builds and publishes `main` from GitHub on every push, so no access key is stored anywhere. The game lives at
<https://root-game.albertd.workers.dev/>. Nothing on `albertd.com` points to it.

Settings for the Cloudflare project, with the root directory left at the repository root:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `bun install --frozen-lockfile && bun run build` |
| Deploy command | `bun run --cwd apps/server deploy` |

Room links show the `workers.dev` address. If that ever matters, the game can move to `root.albertd.com`, which means
moving the domain's DNS to Cloudflare. Personal links and saved seats belong to one address and don't carry over.

## 7. Milestones

Each ends with something playable or measurable. Milestones 0-4 are about correct rules with a plain, clear interface.

| # | Deliver | Done when |
|---|---|---|
| **0. Skeleton** | Workspace, CI, deployed room with toy battle, ambush, reconnect, undo | Two browsers finish it on the real host; CPU per move measured against the 10 ms free limit |
| **1. Core** | State, frames, map and card data, move, rule, battle, craft, dominance, redaction, phase windows, trigger queue | Section 1-5 rules tested; leak test passes; a stub faction and bots exercise the hard cases in 4.1 |
| **2. Marquise + Eyrie** | Both factions, all base card effects, board, panels, prompts, log | **First real 2-player game** |
| **3. Alliance** | Supporters, revolt, Outrage, off-turn prompts | 3-player game (first with dominance, 5.1.3); every removal trigger tested |
| **4. Vagabond** | Items, quests, relationships, coalition | **Full base game, 4 players** |
| **5. Table feel** | Drag and drop, animated pieces and cards, official artwork, own board | A whole turn can be played by dragging, and still by clicking |
| **6. Polish** | Recap, replay, accessibility, notifications. Easier to understand, closer to the real game | Section 8 UX checks pass on a desktop |
| **8. Expansions** | Everything in section 9 | Each piece can be chosen in the lobby as soon as it is done, and the base game stays as it is |
| **7. Phones** | More work on the phone layout, dragging by touch | A whole game can be played on a phone, upright or on its side, without missing anything |

The Vagabond comes last because he breaks most assumptions: he isn't a warrior, ignores rule and can't be removed.
Milestone 1 therefore tests his awkward cases (allied warriors, splitting hits, item damage) with throwaway fixtures
before the interfaces settle.

**Pull requests.** Milestone 0 is one PR. After that, every substantial feature gets its own branch and PR into `main`:
for example the Autumn map, the deck and crafting, and each faction. A milestone is usually several PRs. Each one passes
CI by itself, leaves the game playable, and updates this plan and any `CLAUDE.md` it makes out of date.

**Splitting work across subagents.** Milestones 0 and 1 set the interfaces, so one agent owns the engine core. After
that these run in parallel, each in its own worktree: a faction module, its panel, card effects, content data, and a
tester that writes tests from the Law without reading the implementation.

## 8. Testing

- One test per rule, named by Law number: `law 4.3.1.1: a foiled ambush deals no hits`.
- Properties: no hidden card in any other player's payload, pieces are conserved, a game never stalls with nobody to act.
- Random bots play full games in CI. Any failure is replayable from its seed.
- Favor cards get special attention: one card can trigger Field Hospitals, Outrage, base loss and item damage at once.
- UX checks: at 1440x900 every player's key numbers show without clicking or scrolling; the banner always names who must
  act; someone new to Root can say who is winning and whose decision it is within 10 seconds.

## 9. Risks

| Risk | Response |
|---|---|
| Rule interactions take far longer than the UI | One pull request per faction; tests by Law number; random bots with every faction |
| A faster engine that plays differently | What the rules remember within a step (`core/memory.ts`) is dropped after every event, and every random game in CI works each remembered answer out again and compares it |
| 10 ms CPU limit on Cloudflare's free plan | Measure on the first deploy; the paid plan is $5/month |
| Wrong board or card values | Compared with a physical copy: all correct. Do the same for new content |
| Always asking about ambushes slows long games | Players can say no in advance, until their next turn |

## 10. Open questions

1. ~~Is Cloudflare fine?~~ Yes.
2. ~~Does someone own the physical game?~~ Yes, and the printed values match it.
3. **Show the Alliance's supporter count to everyone?** The Law hides the cards but never mentions the count. Built as yes, unless you object.

Existing alternatives: [Root Digital](https://ledergames.com/products/root-digital) and the free, open-source
haunt-roll-fail.

## 9. Expansions

Everything Leder Games has published for Root, one piece at a time. Each is offered in the lobby when its rules, screens and
tests are done. Nothing changes for a table that chooses none of it.

1. Factions: Lizard Cult (**done**), Riverfolk Company (**done**), Underground Duchy (**done**), Corvid Conspiracy (**done**), Lord of the Hundreds (**done**), Keepers in Iron (**done**),
   Twilight Council (**done**), Lilypad Diaspora (**done**), Knaves of the Deepwood (**done**). Then the other nine Vagabond characters (**done**).
2. Maps: Winter, Lake, Mountain, Marsh, Gorge (**done**). Decks: Exiles and Partisans, Squires and Disciples (**done**).
3. Landmarks (**done**), hirelings (**done**), tables of five and six (**done**), advanced setup (Law 19, **done**), and two Vagabonds (9.7, **done**).
4. The Clockwork bots, last. They follow the Law of Rootbotics, a PDF at [Leder's resources](https://ledergames.com/pages/resources). All eight are **done**. Left out are the cooperative variant and the Advanced Services of the Riverfolk, which are optional. The other bots play like people. Those of the base factions know what their faction is after (`prospects` in their modules), the others only count what is on the table.
