/**
 * The shortest walk across the overworld, for the AI playtest driver.
 *
 * Not a test: it is named so the default test run skips it, the same way `Play.tsx` is, and
 * `tools/playtest/go.sh` runs it with `--testMatch "**\/playtest/Route.tsx"`. It reads
 * `tools/playtest/out/route-req.json` — `{ seed, from: {x, y}, to: {x, y} }` — and writes the
 * keys to walk (w a s d q e z c) to `route-out.txt` beside it, or `NO ROUTE`.
 *
 * With `places` in the request instead of `to`, it lists every town and dungeon within that
 * many tiles, with the steps to walk to each, or `unreachable`.
 *
 * It knows the world from its seed, which no player does. See docs/AI-Playtesting.md for when
 * that is fair to use.
 */

import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { generateChunk, isPassableAtWorld, CHUNK_SIZE } from '../../features/world/utils/ChunkGeneration';

const OUT = join(process.cwd(), 'tools', 'playtest', 'out');

const KEYS: Record<string, string> = {
    '0,-1': 'w', '0,1': 's', '-1,0': 'a', '1,0': 'd',
    '-1,-1': 'q', '1,-1': 'e', '-1,1': 'z', '1,1': 'c'
};
const STEPS = Object.keys(KEYS).map(one => one.split(',').map(Number));

it('routes', () => {
    const request = JSON.parse(readFileSync(join(OUT, 'route-req.json'), 'utf8'));
    const { seed, from } = request;
    const reach: number = request.places ?? 150;
    const key = (x: number, y: number) => `${x},${y}`;

    /* Breadth first over passable tiles; a destination tile is allowed even if it is not. */
    const target = request.to as { x: number; y: number } | undefined;
    const previous = new Map<string, [number, number]>();
    const steps = new Map<string, number>([[key(from.x, from.y), 0]]);
    const queue: Array<[number, number]> = [[from.x, from.y]];
    while (queue.length > 0) {
        const [x, y] = queue.shift()!;
        if (target && x === target.x && y === target.y) break;
        for (const [dx, dy] of STEPS) {
            const nx = x + dx;
            const ny = y + dy;
            const k = key(nx, ny);
            if (steps.has(k) || Math.abs(nx - from.x) > reach || Math.abs(ny - from.y) > reach) continue;
            const isTarget = target !== undefined && nx === target.x && ny === target.y;
            if (!isTarget && !isPassableAtWorld(nx, ny, seed)) continue;
            steps.set(k, steps.get(key(x, y))! + 1);
            previous.set(k, [x, y]);
            queue.push([nx, ny]);
        }
    }

    if (target) {
        const walk: string[] = [];
        let at: [number, number] = [target.x, target.y];
        while (!(at[0] === from.x && at[1] === from.y)) {
            const back = previous.get(key(...at));
            if (!back) { writeFileSync(join(OUT, 'route-out.txt'), 'NO ROUTE'); return; }
            walk.push(KEYS[`${at[0] - back[0]},${at[1] - back[1]}`]);
            at = back;
        }
        writeFileSync(join(OUT, 'route-out.txt'), walk.reverse().join(''));
        return;
    }

    /* `places`: every location in range, nearest walk first. */
    const span = Math.ceil(reach / CHUNK_SIZE) + 1;
    const cx0 = Math.floor(from.x / CHUNK_SIZE);
    const cy0 = Math.floor(from.y / CHUNK_SIZE);
    const lines: Array<[number, string]> = [];
    for (let cx = cx0 - span; cx <= cx0 + span; cx++) {
        for (let cy = cy0 - span; cy <= cy0 + span; cy++) {
            for (const place of generateChunk(seed, cx, cy).locations) {
                const { x, y } = place.position;
                if (Math.max(Math.abs(x - from.x), Math.abs(y - from.y)) > reach) continue;
                const walked = steps.get(key(x, y));
                lines.push([walked ?? 99_999,
                    `${String(walked ?? 'unreachable').padStart(11)}  ${place.kind.padEnd(8)} `
                    + `${place.name} (${x}, ${y}) difficulty ${place.difficulty}`
                    + (place.population ? ` population ${place.population}` : '')
                    + (place.shore ? ` ${place.shore} the coast` : '')]);
            }
        }
    }
    writeFileSync(join(OUT, 'route-out.txt'),
        lines.sort((a, b) => a[0] - b[0]).map(([, line]) => line).join('\n'));
});
