# Run your own server

One Bun process serves the game and runs the rooms. It needs no database and little memory: well under 100 MB on ours.

```sh
git clone https://github.com/Anirban-Majumder/truth-or-stay.git
cd truth-or-stay
bun install
bun run build
bun run start      # http://127.0.0.1:5173
```

| Setting | Default | |
| --- | --- | --- |
| `PORT` | 5180, and 5173 with `bun run start` | To choose one: `PORT=8080 bun server/index.ts` |
| `HOST` | `127.0.0.1` | Only this machine can reach it. Leave it so, and put a proxy in front |

## On the internet

Put a proxy with HTTPS and WebSocket support in front. With [Caddy](https://caddyserver.com) that is the whole configuration:

```
play.example.com {
	reverse_proxy 127.0.0.1:5173
}
```

The proxy must set `X-Forwarded-For`, as Caddy does by itself. The server uses the last address in it to limit how many rooms one visitor may
open and how many codes they may try. Without that header there is no limit.

## Good to know

- Games in progress are saved to `data/rooms.json` every few seconds and when the server stops. A restart does not end them: players come back to their seats, and the
  clock stands still while the server is away.
- All rooms live in the memory of one process, so run exactly one. Hosts that start several copies, or cut connections after a few minutes,
  do not work.
- To keep it running on Linux, use a systemd service with `Restart=always` that runs `bun server/index.ts` in the project folder with `PORT` set.
