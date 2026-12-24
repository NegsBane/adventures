/**
 * Comfort — the plan's *Comfort & morale*, its rooms.
 *
 * A building's comfort (`comfortOf`) adds up from what is inside it and round it:
 *
 * | What | Comfort |
 * | --- | --- |
 * | Its floor | A plank floor 1, flagstone 2, mosaic 3; bare earth nothing |
 * | Its walls | 1 for each tier of its finest wall material (`Materials.ts`) |
 * | Furniture | 1 each: a bed, a table, a bench, a shelf, a hearth |
 * | Decor | What each gives (`data/Decor.ts`) |
 * | Light | 2 with a fixed light reaching inside; underground, a lit room is the more for it |
 * | Room | 1 for every 6 tiles, up to 4 |
 * | Meals | 1 with a Cooking team at work in a kitchen (`MEALS_COMFORT`) |
 *
 * And takes away for a room with **no door** (an open shed), for **darkness** (nothing reaching
 * inside) and for **overcrowding** (more sleepers than beds, among those who sleep there).
 * Outdoors, decor gives comfort to the ground round it (`groundComfortAt`).
 *
 * A **bedroom** is a building with a bed in it. The party sleeping in a comfortable one wakes
 * better rested (`restBuffFor`): a bonus to Constitution, and to Intuition in the best rooms,
 * until the next night, as a meal is (`Character.rested`).
 *
 * Pure.
 */

import { Position, CellType } from '../../room-editor/types/Room';
import { Nourishment } from '../../character-builder/types/Character';
import { Base } from '../types/Base';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { materialTier } from '../data/Materials';
import { decorDef } from '../data/Decor';
import { Building, detectBuildings, buildingAt, hasPurpose } from './Buildings';
import { layerOf, storedTile } from './BaseTiles';
import { fixedLightAt } from './Production';

/** Comfort each floor gives. */
const FLOOR_COMFORT: Partial<Record<CellType, number>> = { planks: 1, path: 2, cobbles: 1, mosaic: 3 };
const FURNITURE: ReadonlySet<string> = new Set(['bed', 'table', 'bench', 'shelf', 'hearth']);
const LIT = 2;
const UNDERGROUND_LIT = 1;
const TILES_PER_ROOM_POINT = 6;
const ROOM_MOST = 4;
export const NO_DOOR_PENALTY = 3;
export const DARK_PENALTY = 2;
export const CROWDING_PENALTY = 1;
/** How far outdoor decor's comfort reaches. */
export const GROUND_REACH = 2;

/** The comfort a bedroom needs for the party to wake better rested, and for the best rest. */
export const RESTFUL = 6;
export const BEST_REST = 12;

export interface Comfort {
    building: Building;
    comfort: number;
    /** Where it comes from, and what it lost, for the overview. */
    notes: string[];
    /** Beds in it. */
    beds: number;
}

/** The finest wall material round a building, as a tier. */
const wallTier = (base: Base, depth: number, building: Building): number => {
    const layer = layerOf(base, depth);
    if (!layer) return 0;
    const inside = new Set(building.interior.map(at => `${at.x},${at.y}`));
    let best = 0;
    building.interior.forEach(at => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const next = { x: at.x + dx, y: at.y + dy };
        if (inside.has(`${next.x},${next.y}`)) return;
        const tile = storedTile(layer, next);
        const recipe = tile?.state === 'built' ? tileRecipe(tile.recipe ?? '') : undefined;
        const choice = recipe && tile?.variant ? materialChoice(recipe, tile.variant) : undefined;
        if (!choice) return;
        best = Math.max(best, choice.consumes.length === 0 ? 1 : Math.max(...choice.consumes.map(one => materialTier(one.item))));
    }));
    return best;
};

/**
 * A building's comfort (see the header). `sleepers` is how many sleep in it, for overcrowding:
 * the stationed members sleeping in the base's bedrooms, shared out by `sleepersOf`.
 */
/** The comfort a Cooking team at work in a kitchen gives every room. */
export const MEALS_COMFORT = 1;
/** The morale under which a member stops working (`Morale.STOPS_WORKING`, not imported: Morale reads this file). */
const STOPPED_BELOW = 2;

/** Whether a Cooking team is at work: a kitchen, and a Cook stationed whose spirits have not stopped them. */
export const cooksAtWork = (base: Base): boolean =>
    (base.stationed ?? []).some(one => one.role === 'cook' && (one.morale ?? 5) >= STOPPED_BELOW) && hasPurpose(base, 'kitchen');

export const comfortOf = (base: Base, depth: number, building: Building, sleepers = 0): Comfort => {
    const layer = layerOf(base, depth);
    const notes: string[] = [];
    let comfort = 0;
    let beds = 0;
    let floor = 0;
    let furniture = 0;
    let decor = 0;
    building.interior.forEach(at => {
        const tile = layer ? storedTile(layer, at) : undefined;
        if (tile?.state !== 'built') return;
        const built = tile.built as CellType | undefined;
        const def = decorDef(tile.recipe);
        if (def) decor += def.comfort;
        else if (built && FURNITURE.has(built)) furniture += 1;
        if (built === 'bed') beds += 1;
        const under = (tile.under?.built ?? (FLOOR_COMFORT[built as CellType] !== undefined ? built : undefined)) as CellType | undefined;
        if (under && FLOOR_COMFORT[under]) floor = Math.max(floor, FLOOR_COMFORT[under]!);
    });
    if (floor > 0) { comfort += floor; notes.push(`floor ${floor}`); }
    const walls = wallTier(base, depth, building);
    if (walls > 0) { comfort += walls; notes.push(`walls ${walls}`); }
    if (furniture > 0) { comfort += furniture; notes.push(`furniture ${furniture}`); }
    if (decor > 0) { comfort += decor; notes.push(`decor ${decor}`); }
    if (cooksAtWork(base)) { comfort += MEALS_COMFORT; notes.push(`meals ${MEALS_COMFORT}`); }
    const room = Math.min(ROOM_MOST, Math.floor(building.interior.length / TILES_PER_ROOM_POINT));
    if (room > 0) { comfort += room; notes.push(`room ${room}`); }
    const lit = building.interior.some(at => fixedLightAt(base, depth, at));
    if (lit) {
        const light = LIT + (depth > 0 ? UNDERGROUND_LIT : 0);
        comfort += light;
        notes.push(`light ${light}`);
    } else {
        comfort -= DARK_PENALTY;
        notes.push(`dark −${DARK_PENALTY}`);
    }
    if (building.doors.length === 0) { comfort -= NO_DOOR_PENALTY; notes.push(`no door −${NO_DOOR_PENALTY}`); }
    const crowded = Math.max(0, sleepers - beds);
    if (crowded > 0) { comfort -= crowded * CROWDING_PENALTY; notes.push(`crowded −${crowded * CROWDING_PENALTY}`); }
    return { building, comfort: Math.max(0, comfort), notes, beds };
};

/** Every building's comfort on a layer, the stationed sharing the beds first room first. */
export const comfortsOf = (base: Base, depth = 0): Comfort[] => {
    const buildings = detectBuildings(base, depth);
    let sleepers = depth === 0 ? (base.stationed ?? []).length : 0;
    return buildings.map(building => {
        const beds = building.interior.filter(at => storedTile(layerOf(base, depth)!, at)?.built === 'bed').length;
        if (beds === 0) return comfortOf(base, depth, building, 0);
        const here = Math.min(sleepers, beds + Math.max(0, sleepers - beds));
        sleepers -= Math.min(sleepers, beds);
        return comfortOf(base, depth, building, here);
    });
};

/** The comfort of the base's rooms together, averaged; 0 with none. */
export const averageComfort = (base: Base): number => {
    const all = comfortsOf(base, 0);
    return all.length === 0 ? 0 : all.reduce((sum, one) => sum + one.comfort, 0) / all.length;
};

/** The comfort decor gives the open ground at a tile: what stands within reach, outside any building. */
export const groundComfortAt = (base: Base, depth: number, position: Position): number => {
    const layer = layerOf(base, depth);
    if (!layer) return 0;
    const buildings = detectBuildings(base, depth);
    let comfort = 0;
    for (let dy = -GROUND_REACH; dy <= GROUND_REACH; dy++) {
        for (let dx = -GROUND_REACH; dx <= GROUND_REACH; dx++) {
            const at = { x: position.x + dx, y: position.y + dy };
            const tile = storedTile(layer, at);
            const def = tile?.state === 'built' ? decorDef(tile.recipe) : undefined;
            if (def && !buildingAt(buildings, at)) comfort += def.comfort;
        }
    }
    return comfort;
};

/** The comfort of the bedroom a bed is in, if it is in one. */
export const bedroomComfortAt = (base: Base, depth: number, bed: Position): number | null => {
    const building = buildingAt(detectBuildings(base, depth), bed);
    if (!building) return null;
    return comfortOf(base, depth, building, 0).comfort;
};

/** What the party wakes with after a night in a bedroom of this comfort, or `null` for an ordinary night. */
export const restBuffFor = (base: Base, comfort: number | null): Nourishment | null => {
    if (comfort === null || comfort < RESTFUL) return null;
    const best = comfort >= BEST_REST;
    return {
        name: `A night at ${base.name}`,
        tier: best ? 2 : 1,
        bonuses: best ? { constitution: 1, intuition: 1 } : { constitution: 1 }
    };
};
