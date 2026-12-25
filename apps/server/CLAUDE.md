# Server

A Cloudflare Worker, with one Durable Object per room.

| File | Job |
|---|---|
| `index.ts` | HTTP: create a room, join, hand over the WebSocket. Checks origin and rate limits. Every other address that isn't a file is the web page, but a missing file is a 404 |
| `gameRoom.ts` | The Durable Object: sockets, alarms, saving, sending |
| `room.ts` | What a room does. Pure: every action returns a new room |
| `store.ts` | Saves to the object's SQLite. Raise `FORMAT` when the tables or `Meta` change shape |

- **Save first, then send.** Each viewer gets their own `viewFor` and `redactEvent`. Never send a `Session` or `GameState`.
- The object sleeps between messages, so anything kept only in memory is lost. What belongs to a socket goes in its
  attachment.
- Bots are players without a token. The alarm makes one decision for them every 1.5 seconds, while somebody is connected. A Clockwork bot is one too, and
  takes the seat of a bot with the faction it stands for.
- A token is a player's only credential. Only its hash is stored, and it never appears in a URL or log.
- Randomness for the game comes from `random.ts` as a seed. The engine does the rest.
- Tests run in the real Workers runtime (`@cloudflare/vitest-plugin`).
- The deploy settings are in [docs/PLAN.md](../../docs/PLAN.md), section 6. The project has to be called `root-game`.
