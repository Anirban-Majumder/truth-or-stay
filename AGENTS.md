# Mystery Rooms

A co-op 3D escape game that runs in the browser: a circus mystery and a horror ward. It is developed on ani-box, which has no GPU.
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
| `bun run golive` | Builds and puts the game live for players (see below) |
| `bun run check` | Tests, type check, production build and a screenshot. Run it before every commit |

Add packages with `bun add`. System tools (Blender, Chromium) come from pacman.

## See what you made

Passing checks do not mean it looks right. After every visual change take a screenshot and open the image;
after every model change open its preview. Look for a black screen, washed-out light, and floating or clipped objects.

- Rooms: `bun run shot name "view=circus&at=x,y,z&look=yaw,pitch&flags=open:ring&crouch"` (yaw 0 is north, positive turns left;
  add `&stats` for draw calls). Interface: `bun run shot name "gallery=board-full&story=ward"`, names in `src/ui/gallery.ts`.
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
- Every puzzle needs a clue that explains it. Answers live only in `server/story`; nothing in `src/` may give one away.

## Models and assets

- Rooms, furniture and props: write `models/<name>.py` with a `build()` function, using the shapes in `models/kit.py`.
  Blender is z-up; the export converts it. Commit the script and the `.glb` together.
- Characters, creatures and animation: scripted ones look poor. Use a ready-made asset and tell the user which one.
- Prefer CC0 sources (Poly Haven, ambientCG, Kenney, Quaternius). Record the source and licence of every
  third-party file in `ASSETS.md`, and check that the licence allows publishing it in this repository.
- Players download everything: keep a prop under about 1 MB and textures at 1K unless seen up close.
  Keep raw downloads out of the repository, in `/mnt/data0/mysteryrooms-assets`.
- Blender previews use Cycles on the CPU. EEVEE needs a GPU.

## The live game

Players use a separate copy in `~/.local/share/mysteryrooms/live`, run by the systemd user service `mysteryrooms` on port 5173.
Tailscale Funnel makes it public on port 8443 (`tailscale funnel --https=8443 off` ends that). Never point Funnel at port 443:
other private apps answer there. This machine has 7 GB of RAM: run one Chromium or Blender at a time.

## Let the user try it

While the live service holds port 5173, stop it first. Start `bun run dev`, then `tailscale serve --bg --https=5173 http://127.0.0.1:5173`. The game is then at
`https://<this machine's tailnet name>:5173`, for the user's own devices only.
Turn it off with `tailscale serve --https=5173 off`.
