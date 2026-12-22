# Mystery Rooms

A 3D horror / mystery-room game that runs in the browser. It is developed on ani-box, which has no GPU.
`src/main.ts` is a placeholder. The user decides the story, rooms, puzzles and look: agree on them before building.

## Commands

| Command | What it does |
| --- | --- |
| `bun run dev` | Dev server on `127.0.0.1:5173` |
| `bun run typecheck` | Type check only |
| `bun run shot [name] [query]` | Opens the page in headless Chromium, saves `shots/<name>.png`, fails on page errors |
| `bun run models [name...]` | Builds `public/models/<name>.glb` from `models/<name>.py`, with a preview in `shots/model-<name>.png` |
| `bun run check` | Type check, production build and a screenshot. Run it before every commit |

Add packages with `bun add`. System tools (Blender, Chromium) come from pacman.

## See what you made

Passing checks do not mean it looks right. After every visual change take a screenshot and open the image;
after every model change open its preview. Look for a black screen, washed-out light, and floating or clipped objects.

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

## Models and assets

- Rooms, furniture and props: write `models/<name>.py` with a `build()` function, using the shapes in `models/kit.py`.
  Blender is z-up; the export converts it. Commit the script and the `.glb` together.
- Characters, creatures and animation: scripted ones look poor. Use a ready-made asset and tell the user which one.
- Prefer CC0 sources (Poly Haven, ambientCG, Kenney, Quaternius). Record the source and licence of every
  third-party file in `ASSETS.md`, and check that the licence allows publishing it in this repository.
- Players download everything: keep a prop under about 1 MB and textures at 1K unless seen up close.
  Keep raw downloads out of the repository, in `/mnt/data0/mysteryrooms-assets`.
- Blender previews use Cycles on the CPU. EEVEE needs a GPU.

## Let the user try it

Start `bun run dev`, then `tailscale serve --bg --https=5173 http://127.0.0.1:5173`. The game is then at
`https://<this machine's tailnet name>:5173`, for the user's own devices only.
Turn it off with `tailscale serve --https=5173 off`.
