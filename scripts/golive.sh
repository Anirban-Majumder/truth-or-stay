#!/usr/bin/env bash
# Builds the game and puts it live: bun run golive [--force]
# The live copy is separate from this checkout, so work in progress cannot reach players. Running games are kept,
# and the version before stays in `previous` and comes back by itself if the new one does not answer.
set -euo pipefail
cd "$(dirname "$0")/.."
home="$HOME/.local/share/mysteryrooms"
playing=$(python3 - "$home/live/data/rooms.json" <<'P'
import json, sys
try: rooms = json.load(open(sys.argv[1]))
except (OSError, ValueError): rooms = []
print(sum(r['phase'] in ('playing', 'lobby') and any(p['online'] for p in r['players']) for r in rooms))
P
)
if [ "$playing" != 0 ] && [ "${1:-}" != --force ]; then
  echo "$playing room(s) have people in them. They would be cut off for a few seconds: use --force to go ahead."
  exit 1
fi
bun run build
rm -rf "$home/next"
mkdir -p "$home/next"
cp -r dist server src package.json tsconfig.json "$home/next/"
ln -s "$PWD/node_modules" "$home/next/node_modules"
systemctl --user stop mysteryrooms
[ ! -d "$home/live/data" ] || cp -r "$home/live/data" "$home/next/data"
rm -rf "$home/previous"
[ ! -d "$home/live" ] || mv "$home/live" "$home/previous"
mv "$home/next" "$home/live"
systemctl --user start mysteryrooms
for _ in $(seq 20); do
  if curl -sf -o /dev/null http://127.0.0.1:5173/; then echo "Live."; exit 0; fi
  sleep 0.5
done
echo "The new version does not answer. Putting the old one back."
systemctl --user stop mysteryrooms
rm -rf "$home/live" && mv "$home/previous" "$home/live"
systemctl --user start mysteryrooms
exit 1
