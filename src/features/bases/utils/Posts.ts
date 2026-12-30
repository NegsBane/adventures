/**
 * Where the stationed are at an hour of the day: at their work by day, by the fire at night.
 *
 * Their work was always done in the record (`Roles.ts`, `CatchUp.ts`), while they themselves stood
 * all day where the party had left them: the miner and the lumberjack in the kitchen, in the way
 * (found in play, 2026-12-30).
 *
 * - **By day** whoever works in a role (`Roles.staffOf`) is at what that role works at: the mine,
 *   the lumber yard, the hearth of the kitchen, the tile the Builders build next. Several share the
 *   places there are. A role whose place is not on the surface is at the way down.
 * - **At night** they are at the campfire, a hearth, a table or a bed, but for those who keep watch,
 *   and the Innkeeper, whose work is the evening.
 * - **Whoever has no work** stays where they were left, as before.
 *
 * Nobody stands where they would be in the way: not in a door or right before one, not in a passage
 * that they would close, only as many in a room as leave it room to walk, and nobody is sent to
 * stand at the way out, where the party arrives.
 *
 * This is for the eye. No rule asks where a worker stands, and in a raid everybody goes to their
 * place there (`Defenders.ts`).
 *
 * Pure.
 */

import type { WorkKind } from '../../live-world/types';
import { CELL_TYPES, CellType, Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Base, BaseTile } from '../types/Base';
import { ROLES, ROLE_IDS, RoleId } from '../data/Roles';
import { BASE_CHUNK_SIZE, campCellAt, EIGHT_WAYS, isCleared, layerOf, parseKey, startingLayout, storedTile, tileKey } from './BaseTiles';
import { detectBuildings, DOOR_CELLS, servingBuildings } from './Buildings';
import { DOWN_CELLS } from './Layers';
import { heldDenAt } from './Dens';
import { startedBuilds } from './CatchUp';
import { staffOf } from './Roles';
import { stationsAt } from './Stationing';

export interface Post {
    /** Where they stand. */
    at: Position;
    /** What they are at, beside them or under their feet. */
    place?: Position;
    /** What they are seen doing there, in the live world. */
    work?: WorkKind;
}

/** What is done at each place, where it is something to be seen. Others only stand by theirs. */
const WORK_AT: Record<string, WorkKind> = {
    quarry: 'mine', mine: 'mine', clay_pit: 'dig', lumber_yard: 'chop', smelter: 'build', tannery: 'build', glassworks: 'build',
    fishing_pier: 'fish', garden_plot: 'pick', coop: 'kneel', barn: 'kneel'
};
const workAt = (recipe: string | undefined): WorkKind | undefined => (recipe?.startsWith('field_') ? 'reap' : WORK_AT[recipe ?? '']);

/** What a role that works in a building is at, inside it. */
const AT_IN_BUILDING: Partial<Record<RoleId, CellType[]>> = {
    quartermaster: ['chest', 'crate', 'shelf'], healer: ['bed'], cook: ['hearth'], militia: ['bed'], innkeeper: ['counter']
};
/** Who does not leave their post at night. */
const NIGHT_WORK: RoleId[] = ['watch', 'militia', 'innkeeper'];
/** What they gather around at night, the best first. */
const BY_NIGHT: CellType[] = ['campfire', 'hearth', 'table', 'bed'];
/** Walked on, but nobody stays there. */
const PASSED: ReadonlySet<string> = new Set([...DOOR_CELLS, 'fence_gate', 'spike_pit', 'snare', 'stairs_up', 'stairs_down', 'hatch_up', 'hatch_down', 'exit']);
/** Free tiles of a room for each who stands in it. */
const ROOM_FOR_EACH = 3;
/** How far from where somebody was left to look for free ground. */
const LEFT_REACH = 16;

const FOUR: Position[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
/** Around a tile, in order: each is beside the next. */
const RING: Position[] = [
    { x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -1, y: -1 }
];
const plus = (a: Position, b: Position): Position => ({ x: a.x + b.x, y: a.y + b.y });
const same = (a: Position, b: Position): boolean => a.x === b.x && a.y === b.y;

/** Where everybody stationed at a base is, by character id. */
export const postsOf = (base: Base, options: { people: Map<string, Character>; night: boolean }): Map<string, Post> => {
    const { people, night } = options;
    const posts = new Map<string, Post>();
    const layer = layerOf(base, 0);
    const stations = stationsAt(base);
    if (!layer || stations.length === 0) return posts;

    const built: Array<{ at: Position; tile: BaseTile }> = Object.entries(layer.chunks).flatMap(([key, chunk]) => {
        const corner = parseKey(key);
        return Object.entries(chunk.tiles ?? {}).filter(([, tile]) => tile.state === 'built').map(([at, tile]) => {
            const local = parseKey(at);
            return { at: { x: corner.x * BASE_CHUNK_SIZE + local.x, y: corner.y * BASE_CHUNK_SIZE + local.y }, tile };
        });
    });
    const cellAt = (at: Position): string | undefined => storedTile(layer, at)?.built ?? campCellAt(0, at);
    const walked = (at: Position): boolean => {
        if (!isCleared(layer, at)) return false;
        const cell = cellAt(at);
        return cell === undefined || cell === 'exit' || CELL_TYPES[cell as CellType]?.walkable === true;
    };
    const isDoor = (at: Position): boolean => DOOR_CELLS.includes(cellAt(at) as CellType);

    /* How many more may stand in each room. */
    const rooms = detectBuildings(base).map(one => ({
        inside: new Set(one.interior.map(tileKey)),
        left: Math.floor(one.interior.filter(at => walked(at) && !isDoor(at)).length / ROOM_FOR_EACH)
    }));
    const roomOf = (at: Position) => rooms.find(one => one.inside.has(tileKey(at)));
    const taken = new Set<string>();
    const exit = startingLayout().exit;

    /** Whether somebody can stand on a tile at all. */
    const free = (at: Position): boolean =>
        !taken.has(tileKey(at)) && walked(at) && !PASSED.has(cellAt(at) ?? '') && heldDenAt(base, 0, at) === null;
    /** Whether whoever stands there leaves everybody else their way. */
    const clearOf = (at: Position): boolean => {
        if (FOUR.some(step => isDoor(plus(at, step)))) return false;
        if ((roomOf(at)?.left ?? 1) <= 0) return false;
        /* What is open around it hangs together without it: from each open side one gets to the others. */
        const open = RING.map(step => walked(plus(at, step)));
        const sides = open.filter((is, i) => is && i % 2 === 0).length;
        let parts = 0;
        open.forEach((is, i) => {
            if (i % 2 === 1 || !is) return;
            const before = (i + 6) % 8;
            if (!(open[(i + 7) % 8] && open[before])) parts++;
        });
        return sides <= 1 || parts <= 1;
    };
    const take = (at: Position): Position => {
        taken.add(tileKey(at));
        const room = roomOf(at);
        if (room) room.left--;
        return at;
    };
    /** A tile beside a place, or the place itself where it is walked on: a field, a tower. */
    const standBy = (place: Position): Position | null =>
        [place, ...FOUR.map(step => plus(place, step)), ...EIGHT_WAYS.filter(step => step.x !== 0 && step.y !== 0).map(step => plus(place, step))]
            .find(at => free(at) && clearOf(at) && !EIGHT_WAYS.some(step => same(plus(at, step), exit))) ?? null;

    /** What a role works at, on the surface. */
    const placesFor = (role: RoleId): Position[] => {
        const def = ROLES[role];
        if (role === 'builder') return startedBuilds(base).filter(job => job.depth === 0).map(job => job.position);
        const made = [...(def.producers ?? []), ...(role === 'farmhand' ? ['coop', 'barn'] : []), ...(def.posts ?? []), ...(role === 'militia' ? ['watchtower'] : [])];
        const outside = built.filter(one => made.includes(one.tile.recipe ?? '') && (!one.tile.anchor || one.tile.anchor === tileKey(one.at))).map(one => one.at);
        const cells = AT_IN_BUILDING[role];
        const inside = def.building && cells ? servingBuildings(base).filter(one => one.purpose === def.building)
            .flatMap(one => one.building.interior.filter(at => cells.includes(cellAt(at) as CellType))) : [];
        if (outside.length + inside.length > 0) return [...outside, ...inside];
        /* What it works at lies below: at the way down. */
        return built.filter(one => (DOWN_CELLS as string[]).includes(one.tile.built ?? '')).map(one => one.at);
    };

    ROLE_IDS.filter(role => !night || NIGHT_WORK.includes(role)).forEach(role => {
        const staff = staffOf(base, role, people);
        const places = staff.length > 0 ? placesFor(role) : [];
        staff.forEach((who, i) => {
            for (let k = 0; k < places.length; k++) {
                const place = places[(i + k) % places.length];
                const at = standBy(place);
                if (!at) continue;
                const recipe = storedTile(layer, place)?.recipe;
                const work = role === 'builder' ? 'build' as const : workAt(recipe);
                posts.set(who.id, { at: take(at), place, ...(work ? { work } : {}) });
                return;
            }
        });
    });

    const fires = night ? BY_NIGHT.flatMap(cell => [
        ...(cell === 'campfire' ? [startingLayout().campfire] : []),
        ...built.filter(one => one.tile.built === cell).map(one => one.at)
    ]) : [];
    stations.filter(one => !posts.has(one.characterId)).forEach((station, i) => {
        for (let k = 0; k < fires.length; k++) {
            const at = standBy(fires[(i + k) % fires.length]);
            if (at) {
                posts.set(station.characterId, { at: take(at), place: fires[(i + k) % fires.length] });
                return;
            }
        }
        /* Where they were left, or as near to it as they are in nobody's way; and if there is no such place, wherever they fit. */
        for (const good of [(at: Position) => free(at) && clearOf(at), free]) {
            for (let ring = 0; ring <= LEFT_REACH; ring++) {
                for (let dy = -ring; dy <= ring; dy++) {
                    for (let dx = -ring; dx <= ring; dx++) {
                        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
                        const at = { x: station.at.x + dx, y: station.at.y + dy };
                        if (!good(at)) continue;
                        posts.set(station.characterId, { at: take(at) });
                        return;
                    }
                }
            }
        }
    });
    return posts;
};
