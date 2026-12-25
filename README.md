<div align="center">

<h1><img src="docs/media/title.webp" width="820" alt="Truth or Stay"></h1>

**Prove what really happened, or never leave.**

A co-op 3D mystery for one to six friends, in the browser. Nothing to install, no account.

### [▶ Play it now](https://truth-or-stay.anirbanmajumder2021.workers.dev)

[![Check](https://github.com/Anirban-Majumder/truth-or-stay/actions/workflows/check.yml/badge.svg)](https://github.com/Anirban-Majumder/truth-or-stay/actions/workflows/check.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-e8a317)](LICENSE)

<a href="docs/media/trailer.mp4?raw=true"><img src="docs/media/trailer.webp" width="820" alt="The trailer: a circus ring under spotlights, a clown, three players, an evidence board, and then a dark ward with a ghost walking towards the camera"></a>

[Download the trailer with sound](docs/media/trailer.mp4?raw=true) (one minute, 10 MB)

</div>

## The game

Somebody opens a room and shares its code. You wake up in a place where something terrible happened one night, and somebody lied about it.
Search it together, tie the clues to each other with red string, and give a statement that holds up before the clock runs out.

| | |
| --- | --- |
| <img src="docs/media/the-last-act.webp" alt="The Big Top: a sand ring under three spotlights"> | <img src="docs/media/ward-nine.webp" alt="The ghost of a night nurse behind her desk, in the light of a torch"> |
| **The Last Act** · 45 minutes<br>Closing night at the circus. The ringmaster has vanished, and so have the takings. You are the suspects. | **Ward Nine** · 50 minutes · horror<br>The sanatorium burned down in 1962. One ward did not. The night nurse is still on duty. |

- **Search everything.** Walk, jump and crawl. Almost everything can be opened, read, moved or talked to.
- **A lucky guess opens nothing.** A lock wants the answer and the clue that explains it. Exits want a statement with proof.
- **One board for the whole team.** What anybody finds is pinned up for everyone, next to your own private notes.
- **Drop out, come back.** Nobody joins after the start, but a lost connection keeps your seat and your progress.
- **Runs on modest machines.** Light is baked in, so integrated graphics are enough. Keyboard and mouse, touch or controller.

## Play

**[truth-or-stay.anirbanmajumder2021.workers.dev](https://truth-or-stay.anirbanmajumder2021.workers.dev)**: open a room, send your friends the link, and start when everybody is in.

To run it yourself you need [Bun](https://bun.sh) 1.4 or newer.

```sh
git clone https://github.com/Anirban-Majumder/truth-or-stay.git
cd truth-or-stay
bun install
bun run build
bun run start      # http://127.0.0.1:5173
```

To put your own copy on the internet, on Cloudflare's free plan or on a server of yours, see [docs/hosting.md](docs/hosting.md).

| | Keyboard and mouse | Controller |
| --- | --- | --- |
| Walk, look | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>, mouse | Sticks |
| Use, open, talk | <kbd>E</kbd> or click | A |
| Jump, crouch | <kbd>Space</kbd>, hold <kbd>C</kbd> or <kbd>Shift</kbd> | RB, B |
| Evidence board | <kbd>N</kbd> | Y |
| Point something out | <kbd>Q</kbd> | X |
| Torch, chat, menu | <kbd>F</kbd>, <kbd>T</kbd>, <kbd>M</kbd> | Right stick, Back, Start |

On a phone, turn it on its side: the left thumb walks, the right one looks. Keys, text size, captions and motion can be changed in the settings.

## How it is made

TypeScript throughout: [three.js](https://threejs.org) (WebGPU, or WebGL 2 where there is none), [Rapier](https://rapier.rs) for movement, plain DOM for
the interface, and a server that referees the game. It runs on Cloudflare, where every room is a [Durable Object](https://developers.cloudflare.com/durable-objects/),
or as one [Bun](https://bun.sh) process anywhere else.

| Folder | What is in it |
| --- | --- |
| `server/` | Rooms, rules and the stories. Answers and clue texts never reach a browser before they are earned |
| `cloud/` | The same server for Cloudflare |
| `src/` | The game in the browser. `src/shared/` holds the maps, the messages and the checks both sides use |
| `models/` | Every prop, as a Blender script |
| `scripts/` | Baking light, mixing sound, filming the trailer, and robots that play the game to test it |
| `tests/` | The rules, both stories solved from start to finish, and whether every spot can be reached |

[docs/design.md](docs/design.md) explains how the puzzles hang together. **It gives away both rooms**, and so does `server/story`. Play first.

## Contribute

Bug reports, fixes and new rooms are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) says how to start.

## Licence and thanks

The code, props and stories are under the [MIT licence](LICENSE). Characters are by [Quaternius](https://quaternius.com), textures by
[ambientCG](https://ambientcg.com), and the sounds by many people on OpenGameArt and Wikimedia Commons, all CC0 or public domain. Every file and
its source is in [ASSETS.md](ASSETS.md).
