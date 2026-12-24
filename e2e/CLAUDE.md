# Browser tests

Playwright, against the built client served by the real Worker.

```sh
bun run test:e2e                                # from the repository root
cd e2e && bun run e2e tests/undo.spec.ts        # one file
E2E_BROWSER=firefox bun run test:e2e board       # or webkit, for Safari. CI runs some of the tests in both
E2E_PORT=8897 bun run test:e2e                  # beside another run; the next port has to be free too
```

- `meet('Ann')` gives each player a browser profile of their own. `person.ts` and `play.ts` do what players do. Find things
  as a player would, by role and visible text.
- `startGame` returns `cats` (Ann, the Marquise) and `birds` (Bob, the Eyrie) after setup. Turn order is random, so use
  `untilActing`. `choose` makes any choice by pressing buttons, best first by the list in `TASTE`: a new action works
  without an entry there, but games may take longer.
- The list of all choices, which is closed for a new player, is open in these tests (`fixtures.ts`), and `choose` presses its
  buttons. A test of the table itself closes it first, as in `board.spec.ts`.
- `startGameWithCult`, `startGameWithRiverfolk`, `startGameWithDuchy`, `startGameWithCorvids`, `startGameWithHundreds`, `startGameWithKeepers`, `startGameWithCouncil`, `startGameWithDiaspora` and `startGameWithKnaves` add Lia, Rio, Mo, Cora, Rex, Kai, Tia, Fern and Nell to the first two.
- `startGameOfThree` adds Dot (Alliance), and `startGameOfFour` also Eve (Vagabond, who still has to choose a forest).
- Dice and cards are random too. A test has to cope with every game, so run a new one with `--repeat-each 5`.
- The limit on connections per minute (status 429) is real and stays on. It counts per address, so `meet` gives each
  player one of their own.
- After every test the fixtures check that no hidden card or token reached the wrong browser, and that no page had errors.
- There are no retries. A test that passes only the second time has found something.
- Some containers come with a browser in `/opt/pw-browsers/chromium`, and then nothing has to be installed.
