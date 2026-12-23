# Official artwork

© Leder Games, art by Kyle Ferrin. It has no open licence, and is here for a private, unofficial game among friends that
sells nothing. If Leder Games asks, take it down. Their [policy](https://ledergames.com/pages/leder-games-policy-on-fan-art-and-merchandise)
is about things for sale and doesn't mention apps.

| Folder | From | Names |
|---|---|---|
| `cards` | [LederCards/cards](https://github.com/LederCards/cards), `content/card-images/root/en-US` | Card id without the number of the copy, quest id, leader or character |
| `items` | The same, `content/card-symbols/root` | Item |

The faction figures come from [LederCards/rules](https://github.com/LederCards/rules), `public/inicon`. They are traced, so that
they stay sharp at any size: `FIGURE` in `src/factions/<id>/icons.ts`.

Converted to WebP, otherwise unchanged. `src/lib/art.test.ts` checks that nothing is missing.
