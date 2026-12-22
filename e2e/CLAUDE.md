# Browser tests

Playwright, against the built client served by the real Worker.

```sh
bun run test:e2e                                # from the repository root
cd e2e && bun run e2e tests/undo.spec.ts        # one file
E2E_PORT=8897 bun run test:e2e                  # beside another run; it also uses the next port
```

- `meet('Ann')` gives each player a browser profile of their own. `person.ts` and `play.ts` do what players do. Find things
  as a player would, by role and visible text.
- After every test the fixtures check that no hidden card or token reached the wrong browser, and that no page had errors.
- There are no retries. A test that passes only the second time has found something.
- Some containers come with a browser in `/opt/pw-browsers/chromium`, and then nothing has to be installed.
