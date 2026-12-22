# Root

Play Root online with friends. See [the plan](docs/PLAN.md).

Needs [Bun](https://bun.sh) and Node 22.19 or newer.

```sh
bun install
bun run dev     # http://localhost:5173
bun run check   # lint, format and types
bun run test
bun run test:e2e  # whole games in real browsers. Once: cd e2e && bunx playwright install chromium
```

## Credits

- Map, card costs, card copies and quest items: transcribed from
  [haunt-roll-fail](https://github.com/haunt-roll-fail/haunt-roll-fail) (MIT License).
- Card names and text: [LederCards/cards](https://github.com/LederCards/cards).
- Cards, items and faction figures: © Leder Games, art by Kyle Ferrin. See [apps/web/public/art](apps/web/public/art/README.md).
  The map and the other pieces are our own drawings.
- Root is a game by Leder Games. This is an unofficial fan project, not made or endorsed by them.
