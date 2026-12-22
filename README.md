# Mystery Rooms

A co-op 3D escape game for the browser. One to six people open a room, share its code, and work out together what
happened there before the clock runs out.

| Room | | Minutes |
| --- | --- | --- |
| **The Last Act** | A circus on closing night. The ringmaster has vanished and you are the suspects. | 45 |
| **Ward Nine** | Horror. A sanatorium burned in 1962. One ward did not, and the night nurse is still on duty. | 50 |

You walk, jump and crawl through the place, open and read what you find, and talk to the people (and ghosts) in it. Finds are
pinned to an evidence board. Tying string between two that belong together tells the team another piece of the plot, and
those pieces are what gets you out. Right guesses without the reason behind them do not open anything.

## Run it

Needs Bun, Node, Blender (models) and Chromium (screenshots).

```sh
bun install
bun run dev      # http://127.0.0.1:5173, with the game server next to it
```

To play for real: `bun run build`, then `bun run start`. One process serves the game and the rooms on `127.0.0.1:5173`
(`PORT` changes it). Put a proxy with HTTPS and WebSocket support in front of it to play over the internet. Running games are
saved to `data/rooms.json`, so a restart does not end them.

## Controls

W A S D walk, mouse looks, Space jumps, hold C or Shift to crouch, E or click touches things. N opens the evidence board, T chats,
Q points something out to the others, F switches the torch, M is the menu. All of these can be changed in the menu.

With a controller: left stick walks, right stick looks, A uses, B crouches or goes back, RB jumps, X points something out, Y opens the board,
pressing the right stick switches the torch, Start is the menu, Back is the chat. On the board X ties two cards and holding RT moves one.

## How it is built

- `server/`: rooms, rules and the stories (`server/story`). Answers and clue texts never reach a browser before they are earned.
- `src/shared/`: the map of each room, the messages, and checks used on both sides.
- `src/`: the game client. three.js (WebGPU, falling back to WebGL 2), Rapier for movement, plain DOM for the interface.
- `models/`: Blender scripts for every prop. `bun run bake` renders the light of a room into one texture, so it looks good on
  integrated graphics.
- [docs/design.md](docs/design.md): plot, maps and full solutions. **Spoilers.**
- [ASSETS.md](ASSETS.md): third-party files and their licences.

[AGENTS.md](AGENTS.md) describes how to work in this repository.
