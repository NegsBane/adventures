#!/bin/sh
# Walk the overworld to a tile, by the shortest passable route, stopping if an encounter starts.
# usage: SEED=<world seed> sh go.sh TX TY [max-steps]
# The route comes from the world seed (src/test/playtest/Route.tsx) — knowledge a player does not
# have. Use it only after honest exploration has failed, and say so in the playtest notes.
HERE=$(cd "$(dirname "$0")" && pwd)
GAME=$(cd "$HERE/../.." && pwd)
[ -z "$SEED" ] && { echo "set SEED to the world seed first"; exit 1; }
POS=$(cd "$HERE" && node play.cjs quiet 2>/dev/null | grep "^WHERE" | grep -o '\-\?[0-9]\+, \-\?[0-9]\+' | head -1)
X=$(echo "$POS" | cut -d, -f1 | tr -d ' '); Y=$(echo "$POS" | cut -d, -f2 | tr -d ' ')
[ -z "$X" ] && { echo "not on the overworld (no position in the header)"; exit 1; }
echo "from $X,$Y to $1,$2"
mkdir -p "$HERE/out"
echo "{\"seed\":$SEED,\"from\":{\"x\":$X,\"y\":$Y},\"to\":{\"x\":$1,\"y\":$2}}" > "$HERE/out/route-req.json"
(cd "$GAME" && npx jest --testMatch "**/playtest/Route.tsx" >/dev/null 2>&1)
R=$(cat "$HERE/out/route-out.txt" | cut -c1-${3:-400})
echo "route: $R"
[ "$R" = "NO ROUTE" ] && exit 1
cd "$HERE" && node play.cjs "walk:$R" log:5 quiet
