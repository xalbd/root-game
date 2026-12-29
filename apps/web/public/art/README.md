# Official artwork

© Leder Games, art by Kyle Ferrin. It has no open licence, and is here for a private, unofficial game among friends that
sells nothing. If Leder Games asks, take it down. Their [policy](https://ledergames.com/pages/leder-games-policy-on-fan-art-and-merchandise)
is about things for sale and doesn't mention apps.

| Folder | From | Names |
|---|---|---|
| `cards` | [LederCards/cards](https://github.com/LederCards/cards), `content/card-images/root/en-US` | Card id without the number of the copy, quest id, leader, character, minister or mood |
| `cards/back` | [Their photo](https://ledergames.com/products/root-a-game-of-woodland-might-and-right) of the Marquise's board, straightened | |
| `items` | [LederCards/cards](https://github.com/LederCards/cards), `content/card-symbols/root`. `club` is from the Vassal module (see `tunnel`) | Item |
| `boards` | [Learning to Play Root](https://ledergames.com/cdn/shop/files/Root_Base_Learn_to_Play_web_Oct_15_2020.pdf), headings of pages 10, 12, 14 and 17 | Faction, whole or only the animals (`-heads`) |
| `boards`, `-back` | The same, the pictures of the boards on pages 7, 12 and 15. It has none of the Vagabond's | Faction |
| `figures` | The same, pages 9, 16 and 20, and the cat from page 4 of [Walking through Root](https://ledergames.com/cdn/shop/files/Root_Base_Walking_Through_Root_web_Oct_15_2020.pdf) | Faction |
| `boards/cult`, `figures/cult` | [Learning to Play the Riverfolk Expansion](https://ledergames.com/pages/resources), pages 2 and 3 | Faction |
| `boards/riverfolk`, `figures/riverfolk` | The same, page 4 and the otter in the boat from the cover, cut out | Faction |
| `boards/duchy`, `figures/duchy` | [Learning to Play the Underworld Expansion](https://ledergames.com/pages/resources), the pages about the Duchy, cut out | Faction |
| `boards/corvid`, `figures/corvid` | The same, the pages about the Corvids, cut out | Faction |
| `boards/hundreds`, `figures/hundreds` | [Learning to Play the Marauder Expansion](https://ledergames.com/pages/resources), pages 2 to 6, cut out | Faction |
| `boards/keepers`, `figures/keepers` | The same, pages 7 to 11, cut out | Faction |
| `boards/council`, `figures/council` | [Learning to Play the Homeland Expansion](https://ledergames.com/pages/resources), pages 8 and 9, cut out | Faction |
| `boards/diaspora`, `figures/diaspora` | The same, pages 2 and 5, cut out | Faction |
| `boards/knaves`, `figures/knaves` | The same, the heading of page 12, cut out | Faction |
| `cards/captain-*` | [LederCards/cards](https://github.com/LederCards/cards), like the other cards. Three of them are also Vagabonds, whose cards differ | Captain |
| `cards/setup-*` | The same, `adset-setup-*` and `card-*adset`, without most of the margin | Faction |
| `cards/hireling-*` | The same, `adset-hirelings-*`, made smaller. Each side of a card is a picture of its own | Hireling |
| `cards/clockwork-*` | The same, `difficulty-*`, `trait-*` and `vagabot-character-*`, made smaller | Clockwork bot |
| `figures/clockwork-*` | The same: the bot on its Easy card, cut to size | Clockwork bot |
| `cards/back-frog`, `cards/pond` | The same, page 3: the back of the frog cards, and what they are discarded onto | |
| `pieces` | [3rd Printing Update Kit](https://ledergames.com/pages/resources), the backs of the boards: pieces of the Marquise, Eyrie, Alliance, Riverfolk and Cult. Learning to Play the Underworld (`citadel`), Marauder (`stronghold`) and Homeland expansions (`assembly`, `governing`, `peaceful`, `militant`, `acclaim`). [Law of Rootbotics](https://ledergames.com/pages/resources), page 21 (`market`). Cut to the shape of the piece. The suits on gardens, trade posts and the mouse base are up to 1.4 times as large as printed, and so are the market and stronghold, to be readable on the map | Building or token |
| `pieces` (plots) | The printed art, 223 pixels wide, found in [DTdat030204/RootWebGame](https://github.com/DTdat030204/RootWebGame) and compared with the rulebook. Cut out, up to 1.2 times as large as printed. The colours of the token are ours to draw, because the owner sees a hidden plot on the colour of the back | `plot` is the back |
| `pieces` (`mob`) | The same place, a large picture that matches the small one in Learning to Play the Marauder Expansion | |
| `pieces` (`vault`, `foothold`) | The Vassal module as well. The vault is traced | |
| `pieces` (`lilypad`, `farm`) | Leder's photo of the [Homeland Hirelings Pack](https://ledergames.com/collections/root), the sheet of cardboard. The farm is traced | |
| `pieces` (`tunnel`, relics, `way-*`) | The [Vassal module of Root](https://vassalengine.org/library/projects/Root), 2.5.0, cut out. The waystations' camp is traced from the Marauder rulebook, with those relics on it | Token, or `way-<type>-<type on the other side>` |
| `boxes` | The first picture of each game in [Leder's shop](https://ledergames.com/collections/root), cut to size | `base`, or the id of the expansion |
| `landmarks` | The same, `landmark-*`, the pieces cut out, with a white and dark edge of our own | Landmark |
| `phases` | Learning to Play Root, page 7. Evening is made as dark as on the real boards | Phase |

The faction figures come from [LederCards/rules](https://github.com/LederCards/rules), `public/inicon`. They are traced, so that
they stay sharp at any size: `FIGURE` in `src/factions/<id>/icons.ts`.

The wooden pieces are traced as well: `WOODEN` in `src/factions/<id>/icons.ts`, `src/factions/vagabond/pawns.ts` and
`src/hirelings/pieces.ts`. Their pictures come from:

- The [Vassal module of Root](https://vassalengine.org/library/projects/Root), 2.5.0: the warriors of the factions up to the
  Marauder Expansion, the warlord, and most hirelings. Its rat looks the wrong way and is mirrored here.
- The [Root wiki on Fandom](https://root.fandom.com): the nine older pawns of the Vagabond, the Flame Bearers and the Vault Keepers.
- Learning to Play the Homeland Expansion, pages 12 to 15: the Skunks, Jailor, Gladiator and Cheat.
- [Leder's shop](https://ledergames.com/collections/root): photos of the Council, the Diaspora and the hirelings of the
  Homeland Hirelings Pack.

Converted to WebP, otherwise unchanged. The strips in `boards` are cut to size, and the pictures ending in `-back` have their mirror image beside them, so that they repeat without a seam. `src/lib/art.test.ts` checks that nothing is missing.
