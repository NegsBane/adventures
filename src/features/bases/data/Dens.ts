/**
 * Monster dens: places, not random spawns — the plan's *Encounters during clearing*.
 *
 * ## Placed with the ground
 *
 * A den is part of a chunk's generation, the way a set piece is: a pure function of the base's
 * seed, the layer and the chunk (`denSiteIn`), so nothing about a den is saved until the party
 * finds it. A chunk holds at most one, kept two tiles in from its edges so that no den is ever in
 * view from the next chunk's ground, and none is in the origin chunk, where the camp is, or in a
 * chunk with a set piece.
 *
 * ## How likely
 *
 * One spot in each chunk is looked at. Its chance of a den is the **den chance** of the tile
 * kind standing there (`TileKinds.DEN_CHANCE`: ruins and caves more than brush), scaled for a
 * chunk (`DEN_CHUNK_SCALE`), and weighted by the **biome** the spot lies in, the **layer** (more
 * below ground) and the **danger** there (`BaseDanger.baseDangerAt`). Danger also tips which
 * kind of den it is towards lairs and guardians, and sets how strong what lives in it is.
 *
 * ## Hidden
 *
 * A den's tiles are generated as the ordinary uncleared ground they stand among, and drawn as
 * that, so nothing shows until clearing reaches it (`utils/Dens.ts`).
 *
 * ## Versions
 *
 * Dens come with generator version 4, whose ground is version 3's exactly. A chunk made by an
 * earlier version has no den, so ground the party has already seen never grows one.
 *
 * Every number here is a placeholder for balancing.
 */

import { CellType, Position } from '../../room-editor/types/Room';
import { Biome } from '../../world/types/Biome';
import { hashLattice } from '../../world/utils/WorldNoise';
import { deriveSeed } from '../../../shared/utils/Rng';
import { Base } from '../types/Base';
import { DEN_CHANCE, tileKind } from './TileKinds';
import { landAt } from '../utils/Overland';
import { baseDangerAt } from '../utils/BaseDanger';

/** The first generator version that places dens. */
export const DEN_GENERATOR_VERSION = 4;

/** How far in from a chunk's edges a den's tiles keep. */
export const DEN_MARGIN = 2;

/** A tile's den chance is per tile; a chunk looks at one spot, so it is scaled up for that. */
export const DEN_CHUNK_SCALE = 4;

/** How much likelier a den is below ground. */
export const UNDERGROUND_DEN_WEIGHT = 1.5;

/** Each step of danger past the first adds this share to a den's chance. */
export const DANGER_DEN_WEIGHT = 0.1;

/** No spot is ever more likely than this to hold a den. */
export const MAX_DEN_CHANCE = 0.75;

/** How den-ridden each biome is. Ocean holds no base ground of its own. */
export const BIOME_DEN_WEIGHT: Record<Biome, number> = {
    [Biome.Ocean]: 0,
    [Biome.Coast]: 0.8,
    [Biome.Grassland]: 0.8,
    [Biome.Forest]: 1.2,
    [Biome.Hills]: 1,
    [Biome.Mountains]: 1.2,
    [Biome.Desert]: 0.9,
    [Biome.Swamp]: 1.3,
    [Biome.Tundra]: 1
};

export type DenType = 'den' | 'lair' | 'guardian' | 'mini_dungeon' | 'event';

/** What an event den turns out to be: something to take, or somebody to help. */
export type DenEvent = 'cache' | 'traveller';

export interface DenTypeDefinition {
    id: DenType;
    name: string;
    where: 'surface' | 'underground' | 'either';
    /** How its ground is drawn while its creatures hold it. */
    floor: CellType;
    /** The biome encounter tags its creatures are drawn with (`EncounterTables.racesForBiome`). */
    tags: string[];
    /** How many creatures, least and most — in each room, for a mini-dungeon. */
    creatures: [number, number];
    /** Levels above the ground's danger for its strongest creature. */
    leaderLevels: number;
    /** What it gives, in words. */
    reward: string;
}

export const DEN_TYPES: Record<DenType, DenTypeDefinition> = {
    den: {
        id: 'den', name: 'den', where: 'surface', floor: 'dirt', tags: ['beast'],
        creatures: [2, 3], leaderLevels: 0, reward: 'Monster loot, and materials'
    },
    lair: {
        id: 'lair', name: 'lair', where: 'surface', floor: 'rubble', tags: ['humanoid', 'bandit'],
        creatures: [3, 4], leaderLevels: 1, reward: 'Better loot, and maybe a cache'
    },
    guardian: {
        id: 'guardian', name: 'guardian\'s ground', where: 'either', floor: 'dirt', tags: ['fey', 'giant', 'elemental'],
        creatures: [1, 1], leaderLevels: 2, reward: 'A mini-boss, and a rare material'
    },
    mini_dungeon: {
        id: 'mini_dungeon', name: 'warren', where: 'underground', floor: 'floor', tags: ['undead', 'aberration', 'beast'],
        creatures: [1, 2], leaderLevels: 0, reward: 'Dungeon loot; its rooms become cleared ground'
    },
    event: {
        id: 'event', name: 'find', where: 'either', floor: 'dirt', tags: [],
        creatures: [0, 0], leaderLevels: 0, reward: 'Loot or a recruit, no fight'
    }
};

/** How much a guardian's health is raised above an ordinary creature of its level. */
export const GUARDIAN_HEALTH = 1.5;

/** One den, as generated: where it is, what it is, and what ground it covers. */
export interface DenSite {
    /** `"depth:cx,cy"`: one den to a chunk at most. */
    id: string;
    type: DenType;
    depth: number;
    /** The spot it was rolled at: its middle. */
    centre: Position;
    /** Its rooms: one for most dens, three for a mini-dungeon. Tiles in base coordinates. */
    rooms: Position[][];
    /** Every tile it covers, rooms and the passages between them. */
    tiles: Position[];
    /** The biome its creatures are drawn from. */
    biome: Biome;
    /** The danger of its ground. */
    danger: number;
    /** The tile kind at its middle, whose yields its materials are drawn from. */
    kind: string;
    /** For an event: what it is. */
    event?: DenEvent;
}

export const denId = (depth: number, cx: number, cy: number): string => `${depth}:${cx},${cy}`;

/**
 * The weights of each kind of den, at this danger, among the kinds found on this layer
 * (`DenTypeDefinition.where`). Danger tips the draw towards lairs and guardians.
 */
const typeWeights = (underground: boolean, danger: number): Array<[DenType, number]> => {
    const all: Array<[DenType, number]> = [
        ['den', 50], ['lair', 15 + danger * 2], ['guardian', 5 + danger * 2], ['mini_dungeon', 40], ['event', 20]
    ];
    return all.filter(([type]) => DEN_TYPES[type].where === 'either'
        || DEN_TYPES[type].where === (underground ? 'underground' : 'surface'));
};

const pickWeighted = <T>(choices: Array<[T, number]>, roll: number): T => {
    const total = choices.reduce((sum, [, weight]) => sum + weight, 0);
    let left = roll * total;
    for (const [choice, weight] of choices) {
        left -= weight;
        if (left < 0) return choice;
    }
    return choices[choices.length - 1][0];
};

/** A diamond of tiles round a middle: radius 1 is 5 tiles, radius 2 is 13. */
const diamond = (at: Position, radius: number): Position[] => {
    const out: Position[] = [];
    for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
            if (Math.abs(dx) + Math.abs(dy) <= radius) out.push({ x: at.x + dx, y: at.y + dy });
        }
    }
    return out;
};

/** A square round a middle, with its corners left as they are when `trim` is set. */
const square = (at: Position, radius: number, trim = false): Position[] => {
    const out: Position[] = [];
    for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
            if (trim && Math.abs(dx) === radius && Math.abs(dy) === radius) continue;
            out.push({ x: at.x + dx, y: at.y + dy });
        }
    }
    return out;
};

/** A passage one tile wide, across and then down, from one tile to another. */
const passage = (from: Position, to: Position): Position[] => {
    let { x, y } = from;
    const out: Position[] = [{ x, y }];
    while (x !== to.x) { x += Math.sign(to.x - x); out.push({ x, y }); }
    while (y !== to.y) { y += Math.sign(to.y - y); out.push({ x, y }); }
    return out;
};

const key = (at: Position) => `${at.x},${at.y}`;

/**
 * The den in one chunk, if it has one — from the chunk's generated ground (`rows`, `[y][x]` as
 * `BaseMap.generateBaseChunk` makes it), so this never generates anything itself.
 */
export const denSiteIn = (options: {
    base: Base;
    depth: number;
    cx: number;
    cy: number;
    generatorVersion: number;
    rows: Array<Array<{ kind: string }>>;
    /** Whether the chunk holds a set piece, which a den keeps out of. */
    setPiece?: boolean;
}): DenSite | null => {
    const { base, depth, cx, cy, generatorVersion, rows } = options;
    if (generatorVersion < DEN_GENERATOR_VERSION) return null;
    if (depth === 0 && cx === 0 && cy === 0) return null;
    if (options.setPiece) return null;

    const size = rows.length;
    const stream = deriveSeed(base.seed, `base:dens:layer:${depth}`);
    const roll = (label: number) => hashLattice(cx * 7 + label, cy * 13 - label, stream);
    const corner = { x: cx * size, y: cy * size };
    const underground = depth > 0;

    /* The spot looked at, with room round it for the largest den. */
    const low = DEN_MARGIN + 2;
    const span = size - 2 * low;
    const local = { x: low + Math.floor(roll(1) * span), y: low + Math.floor(roll(2) * span) };
    const centre = { x: corner.x + local.x, y: corner.y + local.y };
    const kindAt = (at: Position) => rows[at.y - corner.y]?.[at.x - corner.x]?.kind;

    const middle = tileKind(kindAt(centre) ?? '');
    if (!middle || middle.closed) return null;

    const land = depth === 0 && generatorVersion >= 3 && base.worldSeed !== undefined ? landAt(base, centre) : null;
    const biome = land && land.kind !== 'founding' ? land.biome : base.biome;
    const danger = baseDangerAt(base, depth, centre);

    const chance = Math.min(MAX_DEN_CHANCE, DEN_CHANCE[middle.den] * DEN_CHUNK_SCALE
        * (BIOME_DEN_WEIGHT[biome] ?? 1)
        * (underground ? UNDERGROUND_DEN_WEIGHT : 1)
        * (1 + DANGER_DEN_WEIGHT * Math.max(0, danger - 1)));
    if (roll(3) >= chance) return null;

    const type = pickWeighted(typeWeights(underground, danger), roll(4));

    let rooms: Position[][];
    let passages: Position[] = [];
    if (type === 'mini_dungeon') {
        /* Three small rooms and the passages between them, all inside the chunk's margin. */
        const jig = (label: number) => (roll(label) < 0.5 ? 0 : 1);
        const centres = [
            { x: corner.x + DEN_MARGIN + 1 + jig(5), y: corner.y + DEN_MARGIN + 1 + jig(6) },
            { x: corner.x + size - DEN_MARGIN - 2 - jig(7), y: corner.y + DEN_MARGIN + 2 + jig(8) },
            { x: corner.x + Math.floor(size / 2) - 1 + jig(9), y: corner.y + size - DEN_MARGIN - 2 - jig(10) }
        ];
        rooms = centres.map(at => square(at, 1));
        passages = [...passage(centres[0], centres[1]), ...passage(centres[1], centres[2])];
    } else if (type === 'lair') {
        rooms = [square(centre, 2, true)];
    } else if (type === 'guardian') {
        rooms = [square(centre, 1)];
    } else if (type === 'event') {
        rooms = [diamond(centre, 1)];
    } else {
        rooms = [diamond(centre, 2)];
    }

    const seen = new Set<string>();
    const tiles = [...rooms.flat(), ...passages].filter(at => {
        if (seen.has(key(at))) return false;
        seen.add(key(at));
        return true;
    });
    /* All of it on ground that can be opened: no den runs into open water or a wall. */
    if (tiles.some(at => { const kind = tileKind(kindAt(at) ?? ''); return !kind || kind.closed; })) return null;

    return {
        id: denId(depth, cx, cy),
        type, depth, centre, rooms, tiles, biome, danger,
        kind: middle.id,
        ...(type === 'event' ? { event: roll(11) < 0.6 ? 'cache' as const : 'traveller' as const } : {})
    };
};
