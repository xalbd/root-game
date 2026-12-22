# Web client

React, Tailwind and an SVG board. The server's `PlayerView` is the only source of truth.

- **No rules here.** `lib/choose.ts` turns clicks into one of the options the engine offered. If something can't be done,
  show the engine's reason.
- Anything others see about a decision depends only on its public `kind`. The words are in `lib/waiting.ts`: a new kind
  needs some there.
- `lib/store.ts` holds the room and what is selected. `lib/connection.ts` reconnects. `lib/token.ts` keeps the player's
  token in this browser.
- Every player's key numbers stay visible on a desktop without clicking. Details open beside the map, never over it.
- Factions and suits have a shape or icon as well as a colour. Everything works by keyboard.
- A choice that can't be taken back asks for confirmation. Giving a card to another player is one, for every faction.
- `ui/OwnCards.tsx` shows the hand and a faction's `secretPiles`, one at a time. What is asked about comes up by itself.
- A hand that was shown to you stays in sight until you close it (`ui/ShownHands.tsx`). It takes its room from the map, so
  that every player's numbers still fit.
- Later, dragging will pick the same options as clicking, so don't tie a choice to a button.
