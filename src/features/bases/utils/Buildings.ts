/**
 * Buildings: areas a base's walls and doors close in, and what they are for.
 *
 * ## Detected, never placed
 *
 * The game is top-down, so there are no roofs: a **building** is whatever walls and doors fully
 * enclose. It is found by flood fill from beside each wall — four ways, through anything that is
 * not a wall or a door — and an area counts only if the fill stays on cleared ground, closes
 * before `MAX_BUILDING` tiles, and has at least one door in its edge. Worked out from the tiles
 * every time it is asked for, so it follows every wall or door built or taken down, and nothing
 * about it is stored but its purpose.
 *
 * A building is named by its first tile (top row, then leftmost), so it keeps its name while its
 * walls stand.
 *
 * ## Purposes
 *
 * A building can be given a purpose if it holds the tiles that purpose needs (`PURPOSES`), and the
 * purpose gives its bonus. A purpose whose tiles are taken out lapses until they are back. A
 * building needs no purpose: one built for how it looks simply does nothing.
 *
 * - **Storehouse:** storage that grows with its size, and turning loads into items and back.
 * - **Smithy:** iron work at the base goes faster.
 * - **Barracks:** room for militia, by its size. Militia arrive with the *Raids* phase.
 * - **Kitchen** (a hearth and a table): where a Cooking team works.
 * - **Infirmary** (a bed): where Healers work.
 *
 * Pure: a change of purpose hands back a new base for the caller to save.
 */

import { capital, withArticle } from '../../../shared/utils/Words';
import { CellType, Position } from '../../room-editor/types/Room';
import { Base } from '../types/Base';
import { isCleared, layerOf, storedTile, tileKey, parseKey, campCellAt } from './BaseTiles';

/** The cells that close a building in. Fences do not: a fenced yard is a pen, not a building. */
export const WALL_CELLS: CellType[] = ['timber_wall', 'masonry', 'wall', 'iron_wall', 'glass_wall', 'crystal_wall'];
export const DOOR_CELLS: CellType[] = ['door', 'reinforced_door', 'iron_door', 'gate'];

/** The most tiles a building can hold. A larger area is open ground with a long wall round it. */
export const MAX_BUILDING = 400;

export interface Building {
    /** Its first tile, `"x,y"`: its name while its walls stand. */
    id: string;
    /** The tiles inside it. */
    interior: Position[];
    /** The doors in its edge. */
    doors: Position[];
}

const STEPS: Position[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

/**
 * What stands on a tile: what was built there, or the charter's camp (its chest counts for a
 * storehouse). Nothing, where it is broken: a broken wall is a gap and a broken bed no bed
 * (`Breaking.ts`).
 */
const builtCell = (base: Base, depth: number, at: Position): CellType | undefined => {
    const layer = layerOf(base, depth);
    const tile = layer ? storedTile(layer, at) : undefined;
    if (tile?.state === 'broken') return undefined;
    const built = tile?.built as CellType | undefined;
    return built ?? campCellAt(depth, at);
};

/** Every building on a layer of a base. */
export const detectBuildings = (base: Base, depth = 0): Building[] =>
    detectEnclosures(base, depth, WALL_CELLS, DOOR_CELLS, MAX_BUILDING);

/** What fences a pen in: fences, and walls too, which keep a beast in as well. */
export const FENCE_CELLS: CellType[] = ['fence', ...WALL_CELLS];
/** A pen's ways in: a fence gate, or a gate in a wall. */
export const PEN_GATE_CELLS: CellType[] = ['fence_gate', 'gate'];
/** The most open ground a pen can hold. */
export const MAX_PEN = 400;

/**
 * Every pen on a layer of a base (`utils/Animals.ts`): open ground closed in by fences and walls,
 * with a gate in its edge, found as a building is. A broken fence is a gap, and the pen is gone.
 */
export const detectPens = (base: Base, depth = 0): Building[] =>
    detectEnclosures(base, depth, FENCE_CELLS, PEN_GATE_CELLS, MAX_PEN);

/** Ground closed in by `walls`, with at least one of `doors` in its edge, up to `max` tiles. */
const detectEnclosures = (base: Base, depth: number, wallCells: CellType[], doorCells: CellType[], max: number): Building[] => {
    const WALL_CELLS = wallCells, DOOR_CELLS = doorCells, MAX_BUILDING = max;
    const layer = layerOf(base, depth);
    if (!layer) return [];
    const barrier = (at: Position) => {
        const cell = builtCell(base, depth, at);
        return cell !== undefined && (WALL_CELLS.includes(cell) || DOOR_CELLS.includes(cell));
    };

    /* Walls and doors: the only places a building's inside can start beside. */
    const walls: Position[] = [];
    Object.entries(layer.chunks).forEach(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        Object.entries(chunk.tiles ?? {}).forEach(([at, tile]) => {
            const cell = tile.state === 'broken' ? undefined : tile.built as CellType | undefined;
            if (!cell || (!WALL_CELLS.includes(cell) && !DOOR_CELLS.includes(cell))) return;
            const local = parseKey(at);
            walls.push({ x: cx * 16 + local.x, y: cy * 16 + local.y });
        });
    });

    const seen = new Set<string>();
    const buildings: Building[] = [];
    walls.forEach(wall => STEPS.forEach(step => {
        const start = { x: wall.x + step.x, y: wall.y + step.y };
        if (seen.has(tileKey(start)) || barrier(start) || !isCleared(layer, start)) return;

        const inside: Position[] = [];
        const doors = new Map<string, Position>();
        const queue: Position[] = [start];
        const here = new Set<string>([tileKey(start)]);
        let open = false;
        while (queue.length > 0) {
            const at = queue.shift()!;
            inside.push(at);
            if (inside.length > MAX_BUILDING) { open = true; break; }
            for (const one of STEPS) {
                const next = { x: at.x + one.x, y: at.y + one.y };
                const key = tileKey(next);
                if (here.has(key)) continue;
                if (barrier(next)) {
                    if (DOOR_CELLS.includes(builtCell(base, depth, next)!)) doors.set(key, next);
                    continue;
                }
                if (!isCleared(layer, next)) { open = true; break; }
                here.add(key);
                queue.push(next);
            }
            if (open) break;
        }
        here.forEach(key => seen.add(key));
        if (open || doors.size === 0) return;

        const first = [...inside].sort((a, b) => a.y - b.y || a.x - b.x)[0];
        buildings.push({ id: tileKey(first), interior: inside, doors: [...doors.values()] });
    }));
    return buildings;
};

/** The building a tile is inside, if any. */
export const buildingAt = (buildings: Building[], at: Position): Building | null =>
    buildings.find(one => one.interior.some(tile => tile.x === at.x && tile.y === at.y)) ?? null;

// ---------------------------------------------------------------------------
// Purposes
// ---------------------------------------------------------------------------

export type PurposeId = 'storehouse' | 'smithy' | 'barracks' | 'kitchen' | 'infirmary' | 'tavern';

/** Some of what a purpose needs inside: so many of any of these cells. */
export interface PurposeNeed { cells: CellType[]; count: number; said: string }

export interface Purpose {
    id: PurposeId;
    name: string;
    /** What it needs inside: every one of these. */
    needs: PurposeNeed[];
    /** What it gives, in a sentence. */
    gives: string;
}

/**
 * Storage a storehouse holds: a little for itself, and most for every tile inside it. A one-tile
 * closet round a chest held 408, ten times the chest, and could be built again and again (the
 * Phase 1 playtest); it holds 80 now, and a 5-by-5 storehouse, 9 tiles inside, holds 400 as before.
 */
export const STOREHOUSE_BASE = 40;
export const STOREHOUSE_PER_TILE = 40;

/** Extra work each action puts into iron work at a base with a smithy. */
export const SMITHY_WORK = 1;

/** Tiles of barracks floor for each militia member it holds. */
export const BARRACKS_TILES_PER_SLOT = 4;

export const PURPOSES: Record<PurposeId, Purpose> = {
    storehouse: {
        id: 'storehouse', name: 'Storehouse',
        needs: [{ cells: ['chest', 'crate'], count: 1, said: 'a chest or a stockpile crate' }],
        gives: `Holds ${STOREHOUSE_BASE} more, and ${STOREHOUSE_PER_TILE} for every tile inside; turns loads into items and back.`
    },
    smithy: {
        id: 'smithy', name: 'Smithy',
        needs: [{ cells: ['forge'], count: 1, said: 'a forge' }],
        gives: `Iron work at this base goes faster: ${SMITHY_WORK} more work every action.`
    },
    barracks: {
        id: 'barracks', name: 'Barracks',
        needs: [{ cells: ['bed'], count: 2, said: 'two beds' }],
        gives: `Room for one Militia member for every ${BARRACKS_TILES_PER_SLOT} tiles inside.`
    },
    kitchen: {
        id: 'kitchen', name: 'Kitchen',
        needs: [
            { cells: ['hearth'], count: 1, said: 'a hearth' },
            { cells: ['table'], count: 1, said: 'a table' }
        ],
        gives: 'Where a Cooking team works: the party leaves fed.'
    },
    infirmary: {
        id: 'infirmary', name: 'Infirmary',
        needs: [{ cells: ['bed'], count: 1, said: 'a bed' }],
        gives: 'Where Healers work: those stationed here are tended, and the party leaves whole.'
    },
    tavern: {
        id: 'tavern', name: 'Tavern',
        needs: [
            { cells: ['counter'], count: 1, said: 'a bar counter' },
            { cells: ['table'], count: 1, said: 'a table' },
            { cells: ['hearth'], count: 1, said: 'a hearth' },
            { cells: ['barrel'], count: 1, said: 'kegs' }
        ],
        gives: 'Evenings while the party is here: feasts, music, stories, contests and recruits. Where an Innkeeper works.'
    }
};

/** What a purpose needs inside, in words: *a hearth and a table*. */
export const needsSaid = (purpose: PurposeId): string => {
    const said = PURPOSES[purpose].needs.map(one => one.said);
    return said.length <= 1 ? said[0] ?? 'nothing' : `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}`;
};

/** How many of a purpose's tiles a building holds. */
const countInside = (base: Base, depth: number, building: Building, cells: CellType[]): number =>
    building.interior.filter(at => cells.includes(builtCell(base, depth, at) as CellType)).length;

/** Why a building cannot take a purpose, or `null` if it can. */
export const purposeRefusal = (base: Base, depth: number, building: Building, purpose: PurposeId): string | null => {
    const { needs, name } = PURPOSES[purpose];
    return needs.every(need => countInside(base, depth, building, need.cells) >= need.count)
        ? null
        : `${capital(withArticle(name.toLowerCase()))} needs ${needsSaid(purpose)} inside.`;
};

/**
 * What the building around a tile could be and is not yet: the purpose that asks for the most and has it all.
 *
 * A purpose is given at the end of the Build window, below every tile there is to build, and whoever had
 * just put a counter, kegs, a table and a hearth into a house was told of it by nobody.
 */
export const purposeAt = (base: Base, depth: number, at: Position): { building: string; purpose: PurposeId } | null => {
    const building = depth === 0 ? buildingAt(detectBuildings(base, depth), at) : null;
    if (!building || base.purposes?.[building.id]) return null;
    const fit = (Object.keys(PURPOSES) as PurposeId[])
        .filter(id => purposeRefusal(base, depth, building, id) === null)
        .sort((a, b) => PURPOSES[b].needs.length - PURPOSES[a].needs.length || PURPOSES[b].needs[0].count - PURPOSES[a].needs[0].count);
    return fit.length > 0 ? { building: building.id, purpose: fit[0] } : null;
};

/** Give a building a purpose, or take its purpose away with `null`. */
export const assignPurpose = (base: Base, buildingId: string, purpose: PurposeId | null): Base => {
    const purposes = { ...(base.purposes ?? {}) };
    if (purpose) purposes[buildingId] = purpose;
    else delete purposes[buildingId];
    return { ...base, purposes };
};

/** Every building with a purpose that it still has the tiles for, and that purpose. */
export const servingBuildings = (base: Base, depth = 0): Array<{ building: Building; purpose: PurposeId }> =>
    detectBuildings(base, depth).flatMap(building => {
        const purpose = base.purposes?.[building.id];
        return purpose && !purposeRefusal(base, depth, building, purpose) ? [{ building, purpose }] : [];
    });

/** Whether the base has a working building of this purpose. */
export const hasPurpose = (base: Base, purpose: PurposeId): boolean =>
    servingBuildings(base).some(one => one.purpose === purpose);

/** The storage a storehouse holds, by its size. */
export const storehouseCapacity = (building: Building): number =>
    STOREHOUSE_BASE + STOREHOUSE_PER_TILE * building.interior.length;

/** How many militia a barracks has room for. */
export const barracksSlots = (building: Building): number =>
    Math.floor(building.interior.length / BARRACKS_TILES_PER_SLOT);
