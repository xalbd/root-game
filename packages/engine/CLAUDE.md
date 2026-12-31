# Engine

Pure rules: no I/O, clock, `Math.random` or imports from other packages. Read [docs/ENGINE.md](../../docs/ENGINE.md)
before writing a faction, card effect or trigger. It has a table of which rule uses which function.

- `core/` runs any game: frames, events, decisions. `rules/` is Law sections 1 to 5. `factions/` and `effects/` plug in
  through hooks. `content/` is data. `session.ts` adds history, undo and the log. `view.ts` decides who sees what.
- Modules import types from `core/` and functions from `kit.ts` or `rules/`.

## Easy to get wrong

- **What you push runs after your function returns.** Never read the board after `removePieces`, `movePieces` or
  `takeBattle` in the same function. Go on in a new step.
- **Some answers are remembered** while a step runs, such as `rulerOf` and `sourcesOf` (`core/memory.ts`), and forgotten
  after every event. So never change the state in any other way, nor what these return. The random games work out each
  remembered answer again and fail if one is out of date.
- Only events change the state. A new event needs a case in `evolve` and in `redactEvent`, or it won't compile.
- **No tells.** Whether someone is asked may depend only on public facts. Use `askForCard`.
- `unavailable` is only for the player deciding. `kind` and `lawRef` are for everyone, and must give nothing away.
- "As many as possible" (Law 1.5.4) applies to placing and removing, never to costs.
- Raise `SCHEMA` when the saved state changes shape and `RULES_VERSION` when a rule changes. Older games then become
  view-only.
- A pawn can be in a forest, so a seat may have no clearing. It is no warrior: it never rules, and is never removed.
- `actor` is who moves pieces and `seat` is whose they are. They differ when the Vagabond moves an ally's warriors.
- Ask `mapOf(g)` for the map, never `getMap`: it knows what lies on it, such as dealt suits, flooded clearings and opened paths (`content/terrain.ts`). A path can lead over a point that is no clearing (`bends`, `lines`).
- Printed numbers live in one table per faction (`board.ts`). They, and `content/`, were checked against a
  physical copy, so change one only with a copy at hand.

## Tests

- Name them after the Law: `law 6.2.3: a matching card brings those warriors to the keep`. Write them from the Law's
  text, not from the code.
- `test/scene.ts` sets up a situation and answers decisions. `test/stubs` has made-up factions and cards that use every
  part of the engine.
- `test/bots.test.ts` plays random games and checks after every step that nothing is lost, leaked or stuck. Add every new
  faction to the `bots….test.ts` of its expansion, together with the real ones. One file runs on one core, so keep each
  under two minutes: GitHub stops after 15. Name it `bots…` or `computer…`, so that `vitest.config.ts` deals it out
  among the three jobs. The made-up `rogue` is a Vagabond too, so never seat both.
- For a risky rule, break the code and see a test fail.
