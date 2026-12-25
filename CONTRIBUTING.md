# Contributing

Bug reports, fixes, puzzles and whole new rooms are welcome. For anything larger than a fix, open an issue first, so that we agree on it
before you put the work in.

**Play before you read.** [docs/design.md](docs/design.md) and everything in `server/story` hold the full plot and every solution.

## Set up

You need [Bun](https://bun.sh) 1.4 or newer.

```sh
bun install
bun run dev        # http://127.0.0.1:5173
bun test           # rules, both stories solved from start to finish, every spot reachable
bun run build      # type check and production build
```

These are only needed for some work:

| Tool | For |
| --- | --- |
| Node 24 or newer, and Chromium | `bun run shot`, `bun run playtest`, `bun run touchtest`, `bun run trailer`. `CHROMIUM=/path` if it is not in `/usr/bin/chromium` |
| Blender 5 | `bun run models` and `bun run bake` |
| ffmpeg | `bun run trailer` |

## Rules of the house

- **The server decides.** Answers, clue texts and dialogue live in `server/story` and are sent once they are earned. Nothing in `src/` may
  give one away.
- **No guessing.** Every puzzle needs a clue that explains it, and a lock only opens for a team that holds that clue.
- **It runs on integrated graphics.** Light is baked, and live lights come from a small fixed pool. The budgets are at the end of the design file.
- **Look at it.** After a visual change, take a picture with `bun run shot` and open it. Passing tests do not mean it looks right.
- **Know where it comes from.** Third-party files must be CC0, public domain or as free as that, and are listed in [ASSETS.md](ASSETS.md).

[AGENTS.md](AGENTS.md) goes into more detail: how to photograph any corner of a room, how models and light are made, and how the code is laid
out. It is written for coding agents, and just as useful to people.

## Add a room

1. Write the story down as in `docs/design.md`: what really happened, the map, the clues, which clues belong together, the locks.
2. Map: `src/shared/layouts/<room>.ts`. Story: `server/story/<room>.ts`.
3. Props: `models/<name>.py`, then `bun run models <name>` and `bun run bake <room>`.
4. A test that solves it from start to finish, like `tests/circus.test.ts`.

## Send it in

Work on a branch, keep one topic to a pull request, and add a picture for anything that can be seen. By contributing you agree that your work
is released under the [MIT licence](LICENSE).
