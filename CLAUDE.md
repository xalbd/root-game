# Root web app

A private web app for playing the board game Root online with friends. The base game is done, and the expansions are being
added one by one (section 9 of the plan).

- [docs/PLAN.md](docs/PLAN.md): goals, progress, architecture, our rulings, milestones. Read "Where we are" first.
- [docs/ENGINE.md](docs/ENGINE.md): how to write a faction or card effect.

## Commands

```sh
bun install
bun run dev        # http://localhost:5173
bun run check      # lint, format and types
bun run fix        # format, and fix what can be fixed
bun run test       # engine, server and web
bun run test:e2e   # real browsers, against the built app
bun run arena      # bots against those of main (docs/ENGINE.md, Bots)
```

One test file: `cd packages/engine && npx vitest run test/battle.test.ts`. Run check and test before every push, and the
browser tests when anything a player can see or do has changed.

## Priorities

1. **Correct rules.** The Law of Root is the authority. Cite its numbers in code, tests and the interface.
2. **Everyone's state is clear at any moment**, without clicking.
3. **No hidden card ever reaches the wrong player**, not even through timing, wording or a disabled button.
4. Looks come after that. The end state is dragging cards and pieces as on a real table.

## Where things go

`packages/engine` knows the rules and nothing about networks or screens. `packages/protocol` holds the messages. Only
`apps/server` knows about Cloudflare. `apps/web` never decides what is legal: it shows the options the engine offers.
Shared code never asks which faction it is dealing with.

## Conventions

- Modern tooling only: Bun (no npm, pnpm or yarn), TypeScript 7, Biome, Vite, Vitest.
- Small files with one job each. Comments only for a reason the code can't show, or a Law number.
- Text for players is plain and short, in sentence case. Players are "they".
- Card text is official. Use official artwork where Leder has published it (`apps/web/public/art`), and our own drawings
  for the rest. Always credit it.
- Tokens, room links and other secrets never go into logs, URLs sent to the server, or this repository.

## Pull requests

- One per substantial feature, into `main`, stacked if they depend on each other. Merge your own once they pass the tests, then check the live game.
- **In the same pull request, update `docs/PLAN.md`** ("Where we are", our rulings, anything that changed) **and every
  `CLAUDE.md` that is now wrong or lacks something the next person needs.** Keep them short: delete what is out of date.
- Say what wasn't tested.
