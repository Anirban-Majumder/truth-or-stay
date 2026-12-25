# Truth or Stay

A co-op 3D escape game that runs in the browser: a circus mystery and a horror ward. It is developed on a machine without a GPU.
`docs/design.md` is the spec (plot, maps, solutions, performance budget). The user decides the story, rooms, puzzles and look:
agree on changes to them before building, and keep the design file in step.

## Commands

| Command | What it does |
| --- | --- |
| `bun run dev` | Web on `127.0.0.1:5173` and the game server behind it on 5180 |
| `bun run start` | The built game and its server in one process |
| `bun run typecheck` | Type check only |
| `bun run shot [name] [query]` | Opens the page in headless Chromium, saves `shots/<name>.png`, fails on page errors |
| `bun run models [name...]` | Builds `public/models/<name>.glb` from `models/<name>.py`, with a preview in `shots/model-<name>.png` |
| `bun run bake [circus\|ward]` | Renders a room's light into `public/models/baked`. Run it after changing a layout or a model |
| `bun test` | Rules, both stories solved start to finish, reachability of every spot |
| `bun run playtest [circus\|ward]` | Two real browsers play a room through |
| `bun run touchtest [circus\|ward\|pad]` | A phone, or a controller, walks a room in a real browser |
| `bun run trailer` | Films the trailer in the real game and cuts it into `docs/media` (see `scripts/trailer/shots.ts`) |
| `git push` to `main` | Goes live by itself once GitHub's checks pass (`.github/workflows/check.yml`), unless only docs changed |
| `bun run deploy` | The same by hand: builds, and puts the game live on Cloudflare. Players in a game drop out for two seconds |
| `bun run cloud` | The Cloudflare version on this machine, on port 8787 |
| `bun run cloudtest [address]` | Checks seats, saving and files of the Cloudflare version, here (after `bunx cf build --mode cloudflare`) or live |
| `bun run golive` | Builds, and swaps the copy that a systemd user service called `mysteryrooms` serves |
| `bun run check` | Tests, type check, production build and a screenshot. Run it before every commit |

Add packages with `bun add`. System tools (Blender, Chromium) come from pacman.

## See what you made

Passing checks do not mean it looks right. After every visual change take a screenshot and open the image;
after every model change open its preview. Look for a black screen, washed-out light, and floating or clipped objects.

- Rooms: `bun run shot name "view=circus&at=x,y,z&look=yaw,pitch&flags=open:ring&crouch"` (yaw 0 is north, positive turns left;
  add `&stats` for draw calls). Interface: `bun run shot name "gallery=board-full&story=ward"`, names in `src/ui/gallery.ts`.
- The opening of the front page (`src/ui/opening.ts`) does not play with `?webgl`, so `shot` and the robots skip it. Add `&opening` to see it.
- `shot` waits for `data-ready` on `<html>`. Keep setting it after the first real frame.
- Add query parameters for the views you need to check (a room, a camera position) and pass them to `shot`.
- Drawing on the CPU is slow, so do not test movement in real time. Step the simulation at a fixed 1/60 s and
  add a dev-only hook that advances it by N seconds without drawing.
- `shot` forces WebGL 2. Players with WebGPU use the other backend, and speed cannot be judged here at all:
  ask the user to check the final look and the frame rate on a machine with a GPU.

## Code

- Look up Three.js, Rapier and Blender APIs in Context7 first; they change often.
- Import from `three/webgpu` and `three/tsl`. Custom materials use TSL nodes; GLSL `ShaderMaterial` does not work
  with `WebGPURenderer`.
- Units are metres, +y is up, the floor is y = 0.
- Light falls off with distance squared, so a flashlight needs a high intensity or a lower `decay`. Fog multiplies
  the light close to the lamp: tune the two together.
- Visible beams and fog: follow the three.js example `webgpu_volume_lighting`. Offer a low graphics mode without it.
- Browsers block sound and pointer lock until the player clicks.
- Player settings live in `src/preferences.ts` and nowhere else: read `prefs`, follow `onPref`, write `setPref`. Keys go through `means()`.
- Files under `public/{models,textures,sounds}` are loaded through `asset()` or three.js loaders, so that a build can give them a permanent
  address (`scripts/assets.ts`).

- The game must run on integrated graphics: light is baked, live lights come from a small fixed pool. Never add or remove a light
  at run time. Budgets are at the end of `docs/design.md`.
- The server exists twice, around the same `server/house.ts`: `server/app.ts` runs all rooms in one Bun process, and `cloud/worker.ts` makes
  every room a Durable Object. Shared code uses nothing from Node, Bun or Cloudflare. A room there is only in memory while people play:
  whatever must survive belongs in `Room.save()`, and nothing may tick in a lobby or after the end, because that costs the free plan's time.
- Every puzzle needs a clue that explains it. Answers live only in `server/story`; nothing in `src/` may give one away.

## Models and assets

- Rooms, furniture and props: write `models/<name>.py` with a `build()` function, using the shapes in `models/kit.py`.
  Blender is z-up; the export converts it. Commit the script and the `.glb` together.
- Characters, creatures and animation: scripted ones look poor. Use a ready-made asset and tell the user which one.
- Prefer CC0 sources (Poly Haven, ambientCG, Kenney, Quaternius). Record the source and licence of every
  third-party file in `ASSETS.md`, and check that the licence allows publishing it in this repository.
- Players download everything: keep a prop under about 1 MB and textures at 1K unless seen up close.
  Keep raw downloads out of the repository (`RAW_ASSETS` says where they are).
- Blender previews use Cycles on the CPU. EEVEE needs a GPU.
