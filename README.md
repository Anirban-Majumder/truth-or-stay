# Mystery Rooms

A 3D horror / mystery-room game for the browser. Only the toolchain is set up so far; there is no game code yet.

- **Three.js** (WebGPU, falling back to WebGL 2), **Rapier** physics, **TypeScript**, **Vite**
- **Blender** builds the models from Python scripts
- **Chromium** with Playwright takes screenshots

Needs Bun, Node, Blender and Chromium.

```sh
bun install
bun run dev      # http://127.0.0.1:5173
bun run check    # type check, production build, and a screenshot in shots/
```

[AGENTS.md](AGENTS.md) describes how to work in this repository.
