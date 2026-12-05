#!/bin/sh
# List towns and dungeons near the party, with the walking distance to each (or "unreachable").
# usage: SEED=<world seed> sh places.sh [range, default 80]
# Seed knowledge — see the note in go.sh.
HERE=$(cd "$(dirname "$0")" && pwd)
GAME=$(cd "$HERE/../.." && pwd)
[ -z "$SEED" ] && { echo "set SEED to the world seed (node play.cjs worlds)"; exit 1; }
POS=$(cd "$HERE" && node play.cjs quiet 2>/dev/null | grep "^WHERE" | grep -o '\-\?[0-9]\+, \-\?[0-9]\+' | head -1)
X=$(echo "$POS" | cut -d, -f1 | tr -d ' '); Y=$(echo "$POS" | cut -d, -f2 | tr -d ' ')
[ -z "$X" ] && { echo "not on the overworld (no position in the header)"; exit 1; }
mkdir -p "$HERE/out"
echo "{\"seed\":$SEED,\"from\":{\"x\":$X,\"y\":$Y},\"places\":${1:-80}}" > "$HERE/out/route-req.json"
(cd "$GAME" && npx jest --testMatch "**/playtest/Route.tsx" >/dev/null 2>&1)
echo "from ($X, $Y):"; cat "$HERE/out/route-out.txt"; echo
