/**
 * Underground hazards, and where they lie — the plan's *Underground lighting & hazards*
 * (`bases/utils/Hazards.ts` for what happens when one springs).
 *
 * Placed with the ground, like dens: pure in the base's seed, the layer and the chunk, so
 * nothing is stored until one has sprung. Only underground: the surface is stable. Each lies
 * in one tile still to be clear, and springs when the party clears that tile.
 *
 * | Hazard | From layer | In | Hint |
 * | --- | --- | --- | --- |
 * | Cave-in | 1 | rock | cracks |
 * | Flooding | 1 | anything but water | damp |
 * | Gas pocket | 1 | rock | a sour smell |
 * | Unstable floor | 2 | anything but water | a hollow sound |
 * | Lava seep | 3 | anything but water | warmth |
 *
 * Numbers are placeholders for balancing.
 */

import { Position } from '../../room-editor/types/Room';
import { createRng } from '../../../shared/utils/Rng';
import { Base } from '../types/Base';
import { BASE_CHUNK_SIZE, layerOf } from '../utils/BaseTiles';
import { generatedChunk } from './BaseMap';

export type HazardType = 'cave_in' | 'flood' | 'gas' | 'unstable' | 'lava';

export interface HazardDef {
    type: HazardType;
    name: string;
    /** The first layer it lies on. */
    fromDepth: number;
    /** Only in rock: the cells it can lie in. Absent: anything but water and lava. */
    cells?: string[];
    /** What the tile says, before it springs: on its title, and a mark. */
    hint: string;
    /** How it is kept from springing, in a sentence. */
    prevent: string;
    /** Its weight among the hazards a chunk can hold. */
    weight: number;
}

export const HAZARD_TYPES: Record<HazardType, HazardDef> = {
    cave_in: {
        type: 'cave_in', name: 'Cave-in', fromDepth: 1, cells: ['rock', 'crystal'], weight: 4,
        hint: 'Cracks run through this rock. Clear it unsupported and the roof comes down.',
        prevent: 'A support within 3 tiles holds the roof.'
    },
    flood: {
        type: 'flood', name: 'Flooding', fromDepth: 1, weight: 3,
        hint: 'This rock is damp, and cold to the touch. There is water behind it.',
        prevent: 'A pump or a drainage channel within 4 tiles takes the water; walls keep it back.'
    },
    gas: {
        type: 'gas', name: 'Gas pocket', fromDepth: 1, cells: ['rock', 'crystal'], weight: 2,
        hint: 'A sour smell comes off this rock. Keep flames away from it.',
        prevent: 'A ventilation shaft within 4 tiles lets the gas out harmlessly.'
    },
    unstable: {
        type: 'unstable', name: 'Unstable floor', fromDepth: 2, weight: 2,
        hint: 'The ground here sounds hollow underfoot. There is a cavern below.',
        prevent: 'A support within 3 tiles holds the floor.'
    },
    lava: {
        type: 'lava', name: 'Lava seep', fromDepth: 3, weight: 3,
        hint: 'This rock is warm, and the air above it shimmers.',
        prevent: 'Water from a pump or a drainage channel within 4 tiles cools it; walls keep it back.'
    }
};

/** The chance a chunk underground holds a hazard, and a second. */
export const HAZARD_CHANCE = 0.4;
export const SECOND_HAZARD_CHANCE = 0.15;

/** Hazards keep this far in from a chunk's edges. */
export const HAZARD_MARGIN = 1;

export interface HazardSite {
    /** `"depth:x,y"`. */
    id: string;
    type: HazardType;
    depth: number;
    at: Position;
}

export const hazardId = (depth: number, at: Position): string => `${depth}:${at.x},${at.y}`;

/** The hazards a chunk of a base holds: none on the surface, up to two below. */
export const hazardsIn = (base: Base, depth: number, cx: number, cy: number): HazardSite[] => {
    if (depth <= 0) return [];
    const layer = layerOf(base, depth);
    const rng = createRng(`${base.seed}:hazards:${depth}:${cx},${cy}`);
    const count = rng.next() < HAZARD_CHANCE ? (rng.next() < SECOND_HAZARD_CHANCE ? 2 : 1) : 0;
    if (count === 0) return [];
    const rows = generatedChunk({
        seed: base.seed, biome: base.biome, depth, cx, cy, base,
        generatorVersion: layer?.chunks[`${cx},${cy}`]?.generatorVersion
    });
    const types = (Object.values(HAZARD_TYPES) as HazardDef[]).filter(one => depth >= one.fromDepth);
    const sites: HazardSite[] = [];
    for (let i = 0; i < count; i++) {
        const def = rng.pickWeighted(types.map(one => ({ value: one, weight: one.weight })));
        for (let tries = 0; tries < 12; tries++) {
            const x = rng.int(HAZARD_MARGIN, BASE_CHUNK_SIZE - 1 - HAZARD_MARGIN);
            const y = rng.int(HAZARD_MARGIN, BASE_CHUNK_SIZE - 1 - HAZARD_MARGIN);
            const cell = rows[y][x].cell;
            const fits = def.cells ? def.cells.includes(cell) : cell !== 'water' && cell !== 'lava';
            const at = { x: cx * BASE_CHUNK_SIZE + x, y: cy * BASE_CHUNK_SIZE + y };
            if (!fits || sites.some(one => one.at.x === at.x && one.at.y === at.y)) continue;
            sites.push({ id: hazardId(depth, at), type: def.type, depth, at });
            break;
        }
    }
    return sites;
};
