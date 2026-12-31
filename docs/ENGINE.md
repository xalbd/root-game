# Writing rules for the engine

For authors of factions and card effects. [PLAN.md](PLAN.md) explains why the engine looks like this.

Import types from `core/` and everything else from `kit.ts`. Working examples of every feature below are the made-up
factions and cards in `packages/engine/test/stubs`.

## How a game runs

- The state is plain JSON. Only **events** change it: `c.emit(e)` applies and records one.
- If the events of an action don't show what it was, such as a discarded card, emit `named` first: "Overwork" goes in front
  of the next line of the log.
- Rules in progress are **frames** on a stack: `{ kind, step, data }`. The top frame's `enter` runs until something is
  asked. `c.push` starts a nested frame, `c.goto` changes the step of your own, and `c.pop` ends it.
- `c.ask` puts a decision to one seat. The answer goes to `answer` of the frame that asked, then `enter` runs again.
  So `answer` must change the step, change the state, push or pop. Otherwise the same question comes back.
- **What you push runs after your function returns.** `removePieces`, `movePieces`, `takeBattle`, `drawAndDiscard` and
  `runTriggers` can all push. Call `c.goto` to the next step before them, and go on there. Never read the board after
  them in the same function.
- Queries take a `Game`, which is `{ s, rules }`. A `Ctx` is one, so `rulerOf(c, at)` works. Ask queries and never read
  `s.board` directly.
- A win ends the game inside `emit`. Later events in the same step are ignored, so you need no checks.
- Use `c.random` and `c.shuffle` for chance, and nothing else.

## Add a faction

1. Make `factions/<id>/index.ts` with a `FactionModule`, and add it to `factions/index.ts`. Prefix frame names with the
   id.
2. `pieces` lists names, kinds and counts. They start in `supply`. Work out tracks from what is left there. Officers go
   in `boxed` (`warriorsBoxed`). A pawn is placed with `pawnPlaced`.
3. `setup` is a frame that gets `{ seat }`. Emit `startingClearing`, which later factions read from `home`. In the advanced setup
   (`isAdvanced`) it follows the setup card instead: `factions/homelands.ts` says which clearings will do, `settle` marks them,
   and `isMilitant` and `dealtBeside` in the module are for the draft (`rules/advancedSetup.ts`).
4. `phases` names a frame for each phase. Pop it when the phase is over.
5. Menus: add `moveOptions`, `battleOptions` and `craftOptions`, and always `sharedActions`. Carry them out with
   `takeMove`, `takeBattle`, `craftCard` and `takeShared`. Call `takeShared` first in `answer`.
6. `offers` says when the turn itself asks about effects that work at any time in a phase. Set `none` for a phase that is
   one menu with `sharedActions`, or `start` or `end` if only the other end is such a menu.
7. End Evening with `c.pop()` and then `drawAndDiscard(c, seat, n, law)`.
8. `crafters` is usually `pieceCrafters(g, seat, 'workshop')`. Use `activate` if crafting costs something else.
9. Own state goes in `initial`, and changes only in `evolve`, by `c.emit({ type: 'faction', seat, event })`.
10. `redact` lists every own event type, and throws on others. `summary` names each public field. `secrets` is for the
    owner only.

## Add a card effect

Make `effects/<effect>.ts` with an `EffectModule`, and add it to `effects/index.ts`. `id` is `effect` in the card data.

- **Immediate:** `craft(c, self)`. The card is discarded after everything it starts. If it removes every
  enemy piece from some clearings, name them in `clears`, so that players are told beforehand what that sets off.
- **Lasting:** `hooks`, which apply while the card is in the play area. `self` is the owner and the card. If the card
  says to discard it, do so in `use`: `discard(c, self.seat, card, { zone: 'play', seat })`. Warriors can lie on it, in the
  `box` that the module names; `leave` returns them when the card goes. "Return this to hand" is `takeFromPlay`.
- **Must** in the text: `must` on a `phaseAction` at the start or on a `battleAction`. Then there is no way to skip it.

A deck is a file in `content`, named in `DECKS`. A new one also needs its pictures, a line in `apps/web/src/lib/decks.ts`,
a test like `test/botsSquires.test.ts`, and a place in `apps/web/src/ui/reachDecks.test.tsx`.

A card whose effect has no module can't be crafted.

## Add a trigger

Return `Trigger`s from `onRemoved`, `onMoved`, `onBattleStart` or `onBattleEnd`. Each names a frame, its data, and
`because`: the seat whose pieces were removed or moved. The queue asks for an order only if more than one is left to
choose from. Set `independent` if the effect asks nothing and can't affect the others. A trigger may be out of date when
it runs, so check again in its `enter`, and pop if nothing is left to do.

Hooks return triggers. They never emit or ask.

## Add a decision

- Give each option an `id` that is unique in the decision, an `action` for its kind, and `subject`, `from`, `to`, `target`
  and `card` as far as they apply. The client uses these for clicking and dragging.
- One option takes at most one parameter: `count`, `subset` or `allocate`. Ask anything else as a second decision.
  A `subset` or `allocate` can also take fewer, down to `min`, and `atMost` names groups of which only so many go together.
- Say in `costs` which pieces or items an option uses up, if there is no choice, and in `points` what it is certain to score. The
  client shows both before the player decides.
- Explain what can't be done in `unavailable`, with a Law number.
- Say in `refused` why other clearings won't do (`rules/refusals.ts`), so that a wrong click or drop gets an answer.
- What a faction does because of somebody else's choice, such as Outrage, belongs in its `foretells` hook, so that the
  client can say it before they choose. It may only depend on what everyone knows.
- Set `causesTurmoil` on an option that makes the Eyrie fall into turmoil (Law 7.7), so that the client can warn.
- `kind` and `lawRef` are public. Add words for a new `kind` to the faction's folder in `apps/web/src/factions`, or to
  `apps/web/src/lib/waiting.ts` if it isn't about one faction.

**No tells.** Whether someone is asked, and what others see of it, may depend only on public facts. Use `askForCard`,
which asks whenever the hand isn't empty. Offer crafting whenever the player holds a card, even if nothing can be
crafted. `phaseAction.options` and `battleAction.options` must not look at hidden cards, except for `at: 'any'` in Daylight, when
everybody is asked in any case.

## Add a hidden pile

Name it in `piles` with `all`, `owner` or `none` (face down for everybody). The zone is `{ zone: 'pile', seat, pile }`.
`giveCard`, `drawInto` and `discard` work with it, and views, events and undo follow. For cards outside the shared deck,
such as quests, fill it with `pileFilled`. Show a hand only with `showHand`.

## Dominance cards

Discard a card from anywhere with `discard`. A dominance card goes beside the map by itself. Activating, taking and
winning are shared rules.

## Which rule uses what

Names in *italics* are hooks.

| Rule | Uses |
|---|---|
| **Marquise** 6.2.1 | `pieceCrafters` |
| 6.2.2 Keep | *forbidsPlacing* |
| 6.2.3 Field Hospitals | *onRemoved*, one trigger that asks for each clearing; `askForCard`; `placePieces` at the keep |
| 6.3 Setup | `cornersOf`, `oppositeOf`, `placePieces` |
| 6.4 Birdsong wood | `placesOf`, `placePieces` |
| 6.5 Actions, bird cards | own frame data; `discard` |
| 6.5.1, 6.5.2 | `battleOptions`; `moveOptions` twice |
| 6.5.4 Build | `ruledBy`, `canPlace`; an `allocate` over connected clearings; `payPieces`; `score` |
| 6.5.5 Overwork | `matchesClearing`, `placePieces` |
| 6.6, 7.6.2, 8.6.2, 9.6.2-3 | `drawAndDiscard` |
| **Eyrie** 7.2.2 Lords of the Forest | *winsRuleTies* |
| 7.2.3 Disdain, 7.8.1 Builder | *itemPoints* |
| 7.3.2 Setup | `home` of each seat, `oppositeOf` |
| 7.4.2 Decree | open pile per column, `giveCard`; viziers in own state |
| 7.4.3 New roost | `openSlots`, `canPlace`, `warriorsAt` |
| 7.5.2 Decree actions | `moveOptions` and `battleOptions` with a clearing filter; `suitsOf` |
| 7.7 Turmoil | `score` with negative points, `discard` from the pile, `endPhase` |
| 7.8.2 Charismatic | `placePieces` with 2 |
| 7.8.3 Commander | *extraHits*, with its name for the players |
| 7.8.4 Despot | *removalPoints* |
| **Alliance** 8.2.1 | `pieceCrafters` |
| 8.2.2 Guerrilla War | *takesHighRoll*, which returns its name |
| 8.2.3 Supporters | pile with `owner`; `drawInto` |
| 8.2.4 Removing bases | *onRemoved*; `warriorsBoxed` with a negative count |
| 8.2.5.1 One token per clearing | `tokensAt` in the module's own options |
| 8.2.6 Outrage | *onRemoved*, *onMoved*; `askForCard`, `showHand`, `drawInto` |
| 8.4.1 Revolt | `removeAllEnemies`, then a new step for the base and warriors |
| 8.4.2 Spread sympathy | `adjacentTo`, `warriorsAt` (martial law), `score` |
| 8.5.3 Train | `discard`, `warriorsBoxed` |
| 8.6.1.4 Organize | `payPieces`, then `placePieces` in a new step |
| **Vagabond** 9.2.1, 9.5.8 | `crafters` from hammers, `activate` |
| 9.2.2 Pawn | piece kind `pawn`; never in a removal |
| 9.2.2.1 Full removal | *onRemoved*, `wiped` |
| 9.2.3 Nimble | *movesWithoutRule* |
| 9.5.1 Move, 9.2.9.3.2 Hostile clearings | *ownMoves* with only the extra boot. The first boot is paid in your own menu, since Cobbler moves without it |
| 9.2.4 Defenseless | *isDefenseless* |
| 9.2.6 Rolled hits | *maxRolledHits* |
| 9.2.7, 9.2.9.2.4 Taking hits | *absorbs* |
| 9.2.8 Coalition | *formsCoalitions*, *onCoalition* |
| 9.2.9.2.2 Moving with an ally | *ownMoves*; `movePieces` with the ally's warriors |
| 9.2.9.2.3 Attacking with an ally | *onBattleStart*, `joinBattle` |
| 9.2.9.2.4 Ally turns hostile | *onBattleEnd*, `sides.attacker.taken` |
| 9.2.9.3 Hostile | *onRemoved*, `independent` |
| 9.2.9.3.1 Infamy | *removalPoints*. Asked before anyone turns hostile, so leave out the first warrior there |
| 9.3.3, 9.5.5 Quests | piles with `none` and `all`; `pileFilled` |
| 9.3.4, 9.5.3 Ruins | `ruinsFilled`, `itemMoved`, `ruinRemoved` |
| 9.4.1, 9.5, 9.6.1 Items | `itemsChanged` |
| 9.4.2 Slip | `forestsAt`, `clearingsAround`, `adjacentForests`, `movePieces` |
| 9.5.4 Aid | `isPresent`, `giveCard`, `itemMoved` |
| 9.5.6 Strike | `removePieces` with cause `effect` |
| 9.6.4 Capacity | a `subset`, then `itemMoved` to `box` |
| **Lizard Cult** 10.2.1, 10.6.2 | `pieceCrafters` of the Outcast's gardens |
| 10.2.3 Revenge | *onRemoved*, `independent`; `battleIn` says who defends |
| 10.2.4 Pilgrims | *alwaysRules* |
| 10.2.5 Fear of the Faithful | *onRemoved*, `random`, `discard` |
| 10.2.6 Lost Souls | `takesDiscards`: every `discard` goes to that pile, and only from there to the discard pile |
| 10.3.2 Setup | `startingCorners` in `factions/corners.ts` |
| 10.4.3 Conspiracies | `battleOptions` and `moveOptions` with a clearing filter; replacing is `removePieces`, then `placePieces` in a new frame |
| 10.5 Rituals | an open pile for revealed cards, `giveCard` |
| **Riverfolk Company** 11.2.1, 11.5.3 | `crafters` from empty spaces, `craftLimit`; `payToCraft` for Export |
| 11.2.2 Swimmers | *makesRiversPaths*, *swims* |
| 11.2.3 For sale | `openHand`: everybody sees the hand, in the view and in the log |
| 11.2.4 Funds | `boxes` on the board that hold anybody's warriors, moved by `warriorsKept` |
| 11.2.5.1 Trade Disruption | *onRemoved*; `leavesForGood` for pieces that never come back |
| 11.2.6 Buying | *onTurnStart* asks the player whose turn begins |
| 11.2.7.2 Riverboats | *makesRiversPaths* for the buyer. Always pass the seat to `adjacentTo` |
| 11.2.7.3 Mercenaries | *fightsFor*: they rule and battle for that seat, and share the hits |
| **Underground Duchy** 12.2.2 The Burrow | `ownClearing`: a clearing off the map. `adjacentTo` and `clearingsFor` know it, `clearingsOf` leaves it out |
| 12.2.3 Price of Failure | *onRemoved*, once for each time buildings are removed |
| 12.5.2 Ministers | the shared `moveOptions` and `battleOptions` in a step of their own |
| 12.5.3 Swaying | a `subset` with `atMost`: only as many cards of a suit as clearings they match. They go to an open pile |
| **Corvid Conspiracy** 13.2.2 Plots | one piece `plot` for all; which it is stands only in `own`. `secrets` and `faceOf` show it to its owner, `redact` hides it in events, and `reveals` marks an event that tells something new, for undo |
| 13.2.3 Nimble | *movesWithoutRule* |
| 13.2.4 Exposure | *forOthers*: options for everybody else, in every menu made with `sharedActions` |
| 13.2.5 Embedded Agents | *extraHits* |
| 13.7.2 Snare | *forbidsPlacing* and *forbidsLeaving*, which name what stops them and its Law number |
| **Lord of the Hundreds** 14.2.2 The warlord | `champions`: named warriors who count among the warriors. The seat says where each is (`championAt`). `move:a:b:warlord` leads the others, whose number starts at 0 |
| 14.2.4 The Hoard | `keepsItems`: crafted items go to the faction, which decides what they are worth |
| 14.4.1, 14.6.1 Mobs | a token; razing is one `removePieces` for all clearings; `foretells` warns whoever builds there; the mob die uses `random` |
| 14.7.7 Stubborn | *ignoresFirstHit* |
| **Keepers in Iron** 15.2.1 Relics | tokens in `forests`, put there by `forestsFilled`. `tokenTurned` swaps one for its other side, which is a piece with another name (`figure`, then `figure-3`). `forestTokens` lists them |
| 15.2.2 Waystations | a building for each side, `way-<up>-<down>`; `waysLeft` counts both as one |
| 15.2.4 Devout Knights | *ignoresFirstHit*; *ownMoves* asks which relics go along, with an `allocate` that has a `min` |
| 15.2.5 Prized Trophies | *pointsForRemover*, and *onRemoved* to put the relic into a forest |
| 15.3.3 Setup | `edgeOf`: clearings at the edge of the map |
| 15.5.2 Retinue | an open pile for each column; the options of each card have ids of their own and a `note` that names it |
| 15.5.2.2, 15.5.2.3 Losing a card | `consequences` say beforehand if a card will or may be lost |
| **Lilypad Diaspora** 16.2.1 Enclaves | `suitsHere`: what a clearing counts as. Ask `isOfClearing`, `matchesClearing` or `suitsOf`, never the printed suit of the map |
| 16.2.2.1.1 Enclave Defense | `addsDefenders`: several players can stand beside a defender |
| 16.2.3 The Pond | `spend` and `reveal` in `rules/cards.ts` pay with a card, `drawCards` asks where the first comes from. `core/runtime.ts` sends discarded frog cards there |
| **Twilight Council** 17.2.2 Assemblies | a token for each side, `assembly` and `governing` |
| 17.2.3 Governors | *forbidsChanges*. Ask `mayChange` before a rule removes, takes or flips a piece outside of battle; `canPlace` and `readyCrafters` do so themselves |
| 17.2.4 Entreating | *forOthers*, and *onTurnStart* to ask whoever it concerns |
| 17.2.5 Peacekeepers | *joinsBattle*: warriors for either side. A `guard` takes hits after the defender's own warriors |
| 17.4 Revealed cards | an open pile. The card is chosen in one question and the action in the next, and only then is it shown |
| 17.6.1.1 Banish | `banishOptions` and `takeBanish`: a battle with `banishes`, where the attacker's hits move warriors (`rules/banish.ts`). *stopsRolledHits* names what cancels a side's dice, as in looting |
| **Two Vagabonds** 9.7 A second faction with the same rules | `secondOf` in a module that spreads the first one's. `playsLike` gives the first one's id, for pictures and names of decisions, and `SECONDS` what can only be chosen after it |
| **Two Vagabonds** 9.7.3 Looking under a ruin without telling | `searchRuin` in `rules/ruins.ts`. `seenBy` keeps who knows, for `viewFor`, `imagine` and `reseed`. `ruinKept` tells everyone that nothing could be taken |
| **Knaves of the Deepwood** 18.2.1 Not with the Vagabond | `notWith`, which `clashIn` reads for the lobby, the server and `setUp` |
| 18.2.4 Deepwood Runners | `roams`: warriors in forests stand in `camps`, moved by `warriorsCamped`. *ownMoves* adds the moves |
| 18.2.5 Captains | `champions` with `fallLast` |
| 18.2.6, 18.2.7 Prisoners, and getting away | *divertsHits*: a lost warrior goes to a forest instead (`battle.flee`) |
| 18.5.1.3 Filch | *itemPoints* |
| 26.4.2 Instigate | `startBattle(…, instigator)`: buildings and tokens count as removed by them. `battle.attacker` in a forecast says who attacks if somebody else decides |
| 26.5.2 Protector | *forDefender*: who can be enlisted by any defender, by how much that raises the most hits they can roll, and what they get for it |
| 26.6.2 Scorched Earth | The event `clearingScorched`. `canPlace`, `mayMove` and `waysOut` know about it; any other rule that puts a piece somewhere has to ask `isScorched` |
| 26.11.2 Duel | `forgiven` on what is removed: nobody turns hostile |
| 26.12.2 Coerce | `factions/vagabond/coerce.ts` asks for the usual actions in a game where the card already counts as an item |

| Card | Uses |
|---|---|
| Ambush | built into battle |
| Dominance | built in: `sharedActions`, start of Birdsong |
| Item cards | built in |
| Armorers | *battleAction* after the roll, `ignoreHits(rolledAgainst)`, `discard` |
| Sappers | *battleAction* after the roll, as defender, `addHits`, `discard` |
| Brutal Tactics | *battleAction* after the roll, as attacker, `addHits`, `score` for the defender |
| Scouting Party | *ignoresAmbush* |
| Better Burrow Bank | *phaseAction* Birdsong `start`, `drawCards`, then a frame that asks which enemy draws |
| Royal Claim | *phaseAction* Birdsong `any`, `ruledBy`, `score`, `discard` |
| Stand and Deliver! | *phaseAction* Birdsong `any`, `takeRandomCard`, `score` for the other player |
| Command Warren | *phaseAction* Daylight `start`, `battleOptions`, `takeBattle` |
| Codebreakers | *phaseAction* Daylight `any`, `showHand` |
| Tax Collector | *phaseAction* Daylight `any`, `payPieces`, `drawCards` |
| Cobbler | *phaseAction* Evening `start`, `moveOptions`, `takeMove` |
| Favor of the Foxes, Mice, Rabbits | `craft`, `removeAllEnemies` |

*battleAction* also has `side`, for a card that only the attacker or the defender can use, and `beforeRoll`, for Law 4.3.2. No base card needs it.

## Maps

A map is a file in `content/maps`: clearings, paths, rivers, forests with their `ring`, and what is special about it, such as
`closed` paths, a `coast` with its `ferry`, or a `tower`. `dealTerrain` deals its suits and floods before the game, and
`rules/terrain.ts` has the rules of the Ferry, closed paths and the Tower (Law 25). The Ferry is part of a move (`ferry` on the
option and the movement), so every faction that moves by its own rules offers it with `ferriesFor` and `byFerry`.
Then add it to `test/maps.test.ts`, `test/botsMaps.test.ts` and, on the web side, `boardGeometry.test.ts`, `lib/names.ts` and `lib/maps.ts`.
The `x` and `y` of a forest are where its letter and relics lie: clear of the clearings, and of the shield at their top right corner.

## Landmarks

What a landmark is called, says and needs is in `content/landmarks.ts`, and `rules/landmarks.ts` deals and places them before
the factions set up (Law 19.5). Those that only add a suit, a building slot or a way to go are part of the map: `withMarkers`
in `content/terrain.ts` puts them on what `mapOf` returns, so ask `suitsOf`, `stepsFrom` and `openSlots` instead of the
map's own data. The others are modules in `landmarks/`, with the same hooks as a card, except that no seat owns them.
`test/botsLandmarks.test.ts` plays random games with each.

## Hirelings

`content/hirelings.ts` has the texts of the cards and `rules/hirelings.ts` deals them, sets them up and passes them on (Law 22.1).
Each side of a card is a module in `hirelings/`, built with `hireling()` from `base.ts`. In a game, a hireling has a seat of its
own after those of the players, so its pieces are nobody else's (Law 22.3.3): `isHireling`, `controllerOf` and `sideOf` in
`core/hirelings.ts` tell them apart. Loops over `s.seats` see only players; use `partiesOf` where hirelings count too. A question
for its seat goes to its controller, with `as`, which everyone sees and which lights its card. A label or prompt names a player with `playerIn`. What it always does are its `hooks`, and what its controller gains is in `controls`, where `self.hireling` says which.
An option's `note` is written on its clearing while its controller chooses, such as "removes 4 pieces". Then add it to `test/hirelings.test.ts`. `test/botsHirelings.test.ts` finds it by itself.

## Bots

`decide` in `src/bot` answers for a computer player. It deals out again whatever the seat can't see (`imagine.ts`), tries
each option on such tables, plays on at random until the turn is over (`choices.ts`), once doing much and once stopping soon, and compares how the seat stands
(`worth.ts`). It never asks which faction it is. A faction module can say what its position promises for later turns
(`prospects`, in victory points) and which actions are sensible more often than others (`habits`): so far the four of
the base game do. Beyond that, a new faction needs nothing here but a place in
`test/computer.test.ts`, and `imagined` in its module if it has `secrets`. That test also proves that nothing hidden changes what a bot does.

After a change to how bots play, let them play against those of another commit, `origin/main` if you name none:

```sh
bun run arena --games 240                 # each faction in turn, against three bots of the other version
bun run arena --as eyrie --against 9da9057
```

Bots that are no better win 25% with four factions. 240 games leave a margin of about 6 points and take 20 minutes on four
cores. Try things out on some deals and confirm them on others (`--from 4000`). The games go by the rules of the working
copy, so both versions must agree on what is legal.

## Clockwork bots

Leder's automated factions are modules with an `automaton`, in `factions/clockwork/`, built by `automaton()`. Its `script` lists the
steps of each phase, in the order of the board. A step either `does` something at once or offers `acts`, one at a time, as a
question that the server answers for it, so that people can follow. Several acts mean that chance decides. `targets.ts` and
`order.ts` have the tie-breaks of the Law of Rootbotics (2.6), `steps.ts` what several bots share, and `options.ts` difficulty and traits. No person can hold the seat of
one: `CLOCKWORK` lists them, and `isBotTable` says whether any is in a game. Laws are cited as `Rootbotics 4.5.1`. A new bot needs a place in the tables of `test/botsClockwork.test.ts`,
a file in `test/clockwork/`, and on the screen `factions/clockwork/` of the web app: `turns.ts` has words for each step.
A bot without an order card of its own has `orderCard` in its `automaton`. `services.ts` is how bots buy from the Riverfolk: wrap the acts of
placing a building in `orHire`. Plots that treat bots differently ask `isTripped` and `isAutomaton`; whose warriors fight for whom is the hook `fightsFor`.

## Test it

- `test/scene.ts` sets up one situation: `new Scene(factions, arrange, run)`. Name tests after the Law, as in
  `law 4.3.5.2: ...`.
- `test/bot.ts` plays random games and checks after every step that no piece, card or item is lost, that nobody is sent
  a hidden card, and that the state survives saving. A failure prints its seed. They play on a small test map with test cards,
  and on the Autumn map with the base deck and every effect in `effects/index.ts`. Add new factions to
  the `test/bots….test.ts` of its expansion.
