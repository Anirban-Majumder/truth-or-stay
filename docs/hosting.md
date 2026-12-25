# Run your own server

There are two ways: on Cloudflare, which needs no machine of yours and is free for a small circle of friends, or as one process on any
computer that stays on.

## On Cloudflare

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up), [Bun](https://bun.sh) 1.4 and [Node.js](https://nodejs.org) 24 or newer.

```sh
git clone https://github.com/Anirban-Majumder/truth-or-stay.git
cd truth-or-stay
bun install
bunx cf auth login
bun run deploy     # prints the address
```

`cloudflare.config.ts` holds the name, which is also the first part of the address. Files are served by Cloudflare's network, and every room is a
[Durable Object](https://developers.cloudflare.com/durable-objects/): a small server of its own, started near whoever opens the room.

- **What the free plan holds.** By our estimate about eleven full games a day with four players who never stand still, and more in practice. The limit is
  100,000 requests a day, where twenty messages count as one. When it is used up, rooms stop answering until midnight UTC. It never costs
  anything by itself. The paid plan starts at $5 a month.
- **Updates.** `bun run deploy` again. Rooms with people in them get the new version within five minutes: everybody drops out for about two seconds and comes back
  to their seat, and the clock gives that time back.
- **On every push.** `.github/workflows/check.yml` tests and then deploys what is pushed to `main`. For your own copy, change the repository name and the address
  in it, and add two secrets to a GitHub environment called `production`: `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_API_TOKEN` with the single permission
  *Workers Scripts: Edit*.
- **Abuse.** The limit is six new rooms a minute for one address, but Cloudflare counts roughly and a little late: in our test a quick burst got to
  about ninety before it was stopped.
- **Try it first.** `bun run cloud` runs the same thing on your machine, on port 8787. `bun run cloudtest` checks it.

## On your own machine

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

### On the internet

Put a proxy with HTTPS and WebSocket support in front. With [Caddy](https://caddyserver.com) that is the whole configuration:

```
play.example.com {
	reverse_proxy 127.0.0.1:5173
}
```

The proxy must set `X-Forwarded-For`, as Caddy does by itself. The server uses the last address in it to limit how many rooms one visitor may
open and how many codes they may try. Without that header there is no limit.

### Good to know

- Games in progress are saved to `data/rooms.json` every few seconds and when the server stops. A restart does not end them: players come back to their seats, and the
  clock stands still while the server is away.
- All rooms live in the memory of one process, so run exactly one. Hosts that start several copies, or cut connections after a few minutes,
  do not work.
- To keep it running on Linux, use a systemd service with `Restart=always` that runs `bun server/index.ts` in the project folder with `PORT` set.
