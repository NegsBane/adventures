/**
 * What the rooms of a dungeon can have in them, and what kind of room has what.
 *
 * Two lists. `FITTINGS` says what each thing is on the map: the kind of cell the rules and the flat map
 * know it as, and the word by which the live world shows it, where that has a model of its own
 * (`placeCell` of the engine's pack Places). A tomb is a `grave` to every rule and a tomb to the eye. What
 * can be walked over (`litter`) leaves its cell the floor it was.
 *
 * `THEMES` says what belongs together: a sleeping hall has bunks along its walls and trunks beside
 * them, a shrine an altar at its head and candles. `Dressing.ts` puts them where they go.
 */

import { CellType, RoomCell } from '../../../room-editor/types/Room';
import { DungeonNeed, Resident } from './Residents';
import type { Origin } from './Origin';

export interface Fitting {
    /** The cell it is on the map. Absent for what lies about and is walked over: the floor stays what it was. */
    type?: CellType;
    /** What the live world shows, where that is another word than the cell's own. */
    look?: string;
    /** What it is called when somebody points at it, where the cell's own name does not say it. */
    title?: string;
    /** It stands with its back to a wall. */
    wall?: boolean;
}

export const FITTINGS = {
    /* Along a wall */
    bed: { type: 'bed', wall: true },
    trunk: { type: 'crate', look: 'trunk', title: 'Trunk', wall: true },
    cupboard: { type: 'shelf', look: 'cupboard', title: 'Cupboard', wall: true },
    shelf: { type: 'shelf', wall: true },
    bookshelf: { type: 'bookshelf', wall: true },
    desk: { type: 'table', look: 'desk', title: 'Desk', wall: true },
    workbench: { type: 'workbench', wall: true },
    tool_rack: { type: 'weapon_rack', look: 'tool_rack', title: 'Tools on a rack', wall: true },
    armor_stand: { type: 'weapon_rack', look: 'armor_stand', title: 'Armor on a stand', wall: true },
    ore_bin: { type: 'ore_bin', wall: true },
    lumber_rack: { type: 'lumber_rack', wall: true },
    hearth: { type: 'hearth', wall: true },
    tapestry: { type: 'tapestry', wall: true },
    trophy: { type: 'trophy', wall: true },
    press: { type: 'machine', look: 'press', title: 'Press', wall: true },
    alchemy_table: { type: 'alchemy_table', wall: true },
    throne: { type: 'statue', look: 'throne', title: 'Seat of honor', wall: true },
    idol: { type: 'statue', look: 'idol', title: 'Idol', wall: true },
    gong: { type: 'alarm_bell', look: 'gong', title: 'Gong', wall: true },
    bench: { type: 'bench', wall: true },
    /* Anywhere */
    table: { type: 'table' },
    crate: { type: 'crate' },
    barrel: { type: 'barrel' },
    sacks: { type: 'crate', look: 'sacks', title: 'Sacks' },
    box: { type: 'crate', look: 'box', title: 'Boxes' },
    urn: { type: 'barrel', look: 'urn', title: 'Urns' },
    vase: { type: 'barrel', look: 'vase', title: 'Jars' },
    bedroll: { type: 'bedroll' },
    campfire: { type: 'campfire' },
    cauldron: { type: 'campfire', look: 'cauldron', title: 'Cauldron' },
    cook_spit: { type: 'campfire', look: 'cook_spit', title: 'Spit over a fire' },
    brazier: { type: 'brazier' },
    candelabrum: { type: 'candelabrum' },
    banner: { type: 'banner' },
    altar: { type: 'altar' },
    statue: { type: 'statue' },
    obelisk: { type: 'statue', look: 'obelisk', title: 'Obelisk' },
    pillar: { type: 'statue', look: 'pillar', title: 'Pillar' },
    broken_pillar: { type: 'statue', look: 'broken_pillar', title: 'Broken pillar' },
    bookstand: { type: 'table', look: 'bookstand', title: 'Book on a stand' },
    grave: { type: 'grave' },
    tomb: { type: 'grave', look: 'tomb', title: 'Tomb' },
    cage: { type: 'machine', look: 'cage', title: 'Cage' },
    stocks: { type: 'machine', look: 'stocks', title: 'Stocks' },
    forge: { type: 'forge' },
    charcoal: { type: 'lumber_yard', look: 'charcoal', title: 'Charcoal' },
    woodpile: { type: 'lumber_yard', title: 'Stacked wood' },
    machine: { type: 'machine' },
    millstone: { type: 'machine', look: 'millstone', title: 'Millstone' },
    winch: { type: 'winch' },
    pump: { type: 'pump' },
    trough: { type: 'crate', look: 'trough', title: 'Trough' },
    haystack: { type: 'crate', look: 'haystack', title: 'Hay' },
    wheelbarrow: { type: 'crate', look: 'wheelbarrow', title: 'Wheelbarrow' },
    cart: { type: 'crate', look: 'cart', title: 'Cart' },
    tent: { type: 'tent' },
    /* What grew, and what came down */
    boulder: { type: 'rock', look: 'boulder', title: 'Fallen rock' },
    stalagmites: { type: 'rock', look: 'stalagmites', title: 'Stalagmites' },
    cave_pillar: { type: 'rock', look: 'cave_pillar', title: 'Pillar of rock' },
    crystal: { type: 'crystal' },
    glow_crystal: { type: 'glow_crystal' },
    fungus: { type: 'fungus' },
    giant_mushroom: { type: 'fungus', look: 'giant_mushroom', title: 'Giant mushrooms' },
    roots: { type: 'roots' },
    bone_heap: { type: 'grave', look: 'node_game', title: 'Bones' },
    /* What lies about: people walk over it */
    bones: { look: 'bones', title: 'Old bones' },
    skeleton: { look: 'skeleton', title: 'Somebody who stayed here' },
    pebbles: { look: 'pebbles', title: 'Loose stones' },
    debris: { look: 'rubble', title: 'Rubble' },
    mushrooms: { look: 'mushrooms', title: 'Mushrooms' },
    litter: { look: 'litter', title: 'What somebody left behind' },
    papers: { look: 'papers', title: 'Papers on the floor' },
    candles: { look: 'candles', title: 'Candles' },
    straw_mats: { look: 'straw_mats', title: 'Straw mats' },
    webs: { look: 'cobwebs', title: 'Cobwebs' },
    stalactites: { look: 'stalactites', title: 'Stalactites overhead' },
    rug: { look: 'rug', title: 'Rug' },
    mushroom_bed: { look: 'mushroom_bed', title: 'Mushroom bed' },
    props: { look: 'support', title: 'Props under the roof' }
} satisfies Record<string, Fitting>;

/** What only rock that nobody worked has, and what stands there where somebody has. */
export const NOT_IN_MASONRY: Partial<Record<FittingId, FittingId>> = {
    stalactites: 'debris', stalagmites: 'vase', cave_pillar: 'pillar', boulder: 'crate'
};

export type FittingId = keyof typeof FITTINGS;
export const fittingOf = (id: FittingId): Fitting => FITTINGS[id];

/** The floors that something can stand on, by the word for each that the live world knows. Rubble lies on slabs. */
const UNDER: Partial<Record<CellType, string>> = { floor: 'floor', silt: 'silt', path: 'path', mosaic: 'mosaic', rubble: 'floor' };
export const floorUnder = (type: CellType): string | undefined => UNDER[type];

/** The cell with a thing on it, and the floor it stands on. What is walked over keeps that floor on every map. */
export const fitted = (cell: RoomCell, id: FittingId): RoomCell => {
    const { type, look, title } = fittingOf(id);
    const under = id === 'mushroom_bed' ? undefined : floorUnder(cell.type);
    return {
        ...cell,
        ...(type ? { type, walkable: false } : {}),
        properties: { ...cell.properties, ...(look ? { look } : {}), ...(title ? { title } : {}), ...(under ? { under } : {}) }
    };
};

type Often = Partial<Record<FittingId, number>>;

/** A few things that belong together in the open, around the first of them. */
export interface Cluster { middle: FittingId; around: FittingId[]; most: number }

export interface Theme {
    /** What a large room is about: at its head, on its dais, or in its middle. */
    focal: Often;
    /** Along the walls. */
    walls: Often;
    /** Standing free, in twos and threes. */
    clusters: Cluster[];
    /** Lying about. */
    floor: Often;
    /** Rows of pillars suit it, where somebody built it. */
    pillars?: boolean;
}

const seat: Cluster = { middle: 'table', around: ['bench', 'bench'], most: 2 };
const stack: Cluster = { middle: 'crate', around: ['barrel', 'crate', 'sacks'], most: 3 };
const fire: Cluster = { middle: 'campfire', around: ['bedroll', 'bedroll', 'bedroll', 'box'], most: 4 };

export const THEMES = {
    living: {
        focal: { hearth: 3, brazier: 2, table: 2 },
        walls: { bench: 3, barrel: 2, cupboard: 2, crate: 2, trunk: 1, banner: 1, shelf: 1, sacks: 1 },
        clusters: [seat, seat, stack],
        floor: { litter: 3, bones: 1, straw_mats: 1, rug: 1 },
        pillars: true
    },
    sleep: {
        focal: { brazier: 3, hearth: 2 },
        walls: { bed: 7, trunk: 4, bedroll: 2, armor_stand: 1, barrel: 1 },
        clusters: [seat, fire, { middle: 'bedroll', around: ['bedroll', 'box'], most: 2 }],
        floor: { straw_mats: 4, litter: 3, rug: 1 }
    },
    guard: {
        focal: { brazier: 4, gong: 1 },
        walls: { armor_stand: 3, tool_rack: 1, barrel: 2, bench: 3, crate: 2, banner: 2, trunk: 1 },
        clusters: [seat, seat, stack],
        floor: { litter: 2, bones: 1, straw_mats: 1 },
        pillars: true
    },
    store: {
        focal: { cart: 2, crate: 1, brazier: 1 },
        walls: { crate: 5, barrel: 4, shelf: 4, sacks: 4, cupboard: 1, box: 2, vase: 1 },
        clusters: [stack, stack, { middle: 'barrel', around: ['barrel', 'box'], most: 2 }],
        floor: { litter: 4, debris: 1, webs: 1 }
    },
    kitchen: {
        focal: { cauldron: 3, cook_spit: 3, hearth: 2 },
        walls: { barrel: 3, sacks: 3, shelf: 2, cupboard: 3, woodpile: 1, crate: 1 },
        clusters: [seat, { middle: 'table', around: ['sacks', 'barrel'], most: 2 }],
        floor: { litter: 4, bones: 4, webs: 1 }
    },
    works: {
        focal: { forge: 3, machine: 2, millstone: 1 },
        walls: { workbench: 4, tool_rack: 4, lumber_rack: 2, ore_bin: 2, press: 1, barrel: 2, shelf: 1 },
        clusters: [{ middle: 'machine', around: ['crate', 'barrel'], most: 2 }, { middle: 'charcoal', around: ['ore_bin'], most: 1 }, stack],
        floor: { litter: 3, debris: 1, papers: 1 }
    },
    mine: {
        focal: { winch: 1, machine: 2, brazier: 2 },
        walls: { ore_bin: 4, tool_rack: 3, boulder: 3, crate: 1, barrel: 1, lumber_rack: 1 },
        clusters: [{ middle: 'boulder', around: ['wheelbarrow'], most: 1 }, { middle: 'ore_bin', around: ['wheelbarrow', 'crate'], most: 2 }],
        floor: { pebbles: 5, props: 4, debris: 2, litter: 1 }
    },
    study: {
        focal: { bookstand: 3, candelabrum: 2, alchemy_table: 1 },
        walls: { bookshelf: 6, desk: 3, shelf: 2, candelabrum: 2, trunk: 1, tapestry: 1 },
        clusters: [{ middle: 'table', around: ['bench', 'candelabrum'], most: 2 }, { middle: 'bookstand', around: ['candelabrum'], most: 1 }],
        floor: { papers: 6, candles: 1, rug: 2 }
    },
    laboratory: {
        focal: { alchemy_table: 3, machine: 2, cauldron: 1 },
        walls: { alchemy_table: 3, shelf: 4, bookshelf: 2, desk: 2, vase: 2, cage: 1 },
        clusters: [{ middle: 'table', around: ['vase', 'bookstand'], most: 2 }, { middle: 'cage', around: ['box'], most: 1 }],
        floor: { papers: 4, litter: 2, candles: 1 }
    },
    worship: {
        focal: { altar: 4, idol: 3, statue: 2 },
        walls: { statue: 2, candelabrum: 3, bench: 2, tapestry: 2, banner: 2, brazier: 1, urn: 2, gong: 1 },
        clusters: [{ middle: 'bench', around: ['bench'], most: 1 }, { middle: 'bench', around: ['bench'], most: 1 }, { middle: 'brazier', around: [], most: 0 }],
        floor: { candles: 5, rug: 2, debris: 1 },
        pillars: true
    },
    ritual: {
        focal: { altar: 4, obelisk: 3, brazier: 1 },
        walls: { candelabrum: 3, idol: 2, banner: 2, urn: 2, bookstand: 1, cage: 1, statue: 1 },
        clusters: [{ middle: 'obelisk', around: ['candelabrum'], most: 1 }, { middle: 'brazier', around: [], most: 0 }],
        floor: { candles: 6, bones: 2, skeleton: 1 },
        pillars: true
    },
    burial: {
        focal: { tomb: 5, statue: 1 },
        walls: { tomb: 3, urn: 4, grave: 3, statue: 1, candelabrum: 1, bone_heap: 2 },
        clusters: [{ middle: 'tomb', around: ['urn', 'candelabrum'], most: 2 }, { middle: 'tomb', around: ['urn'], most: 1 }],
        floor: { bones: 4, skeleton: 3, candles: 2, webs: 2, debris: 1 },
        pillars: true
    },
    prison: {
        focal: { cage: 3, stocks: 3 },
        walls: { cage: 2, bench: 1, bedroll: 2, barrel: 1, bone_heap: 1 },
        clusters: [{ middle: 'stocks', around: [], most: 0 }, { middle: 'cage', around: [], most: 0 }],
        floor: { straw_mats: 6, skeleton: 3, bones: 3, litter: 3 }
    },
    leader: {
        focal: { throne: 8 },
        walls: { banner: 3, trunk: 3, tapestry: 3, trophy: 3, candelabrum: 2, armor_stand: 2, bench: 1 },
        clusters: [seat, { middle: 'brazier', around: [], most: 0 }],
        floor: { rug: 5, bones: 1, litter: 1 },
        pillars: true
    },
    treasure: {
        focal: { statue: 2, brazier: 1, trunk: 2 },
        walls: { trunk: 5, box: 3, vase: 3, shelf: 2, crate: 2, armor_stand: 1, trophy: 1 },
        clusters: [{ middle: 'trunk', around: ['box', 'vase'], most: 2 }],
        floor: { litter: 1, skeleton: 1, rug: 1, debris: 1 }
    },
    beasts: {
        focal: { bone_heap: 2, haystack: 2 },
        walls: { haystack: 3, trough: 3, cage: 2, bone_heap: 2, barrel: 1 },
        clusters: [{ middle: 'haystack', around: ['trough'], most: 1 }],
        floor: { bones: 5, straw_mats: 4, litter: 1 }
    },
    growing: {
        focal: { giant_mushroom: 5, fungus: 2 },
        walls: { fungus: 5, giant_mushroom: 2, roots: 2, barrel: 1, sacks: 1 },
        clusters: [{ middle: 'giant_mushroom', around: ['fungus'], most: 1 }],
        floor: { mushrooms: 6, mushroom_bed: 5, webs: 1 }
    },
    water: {
        focal: { statue: 1, pump: 2, stalagmites: 1 },
        walls: { barrel: 3, pump: 1, bench: 1, vase: 1, stalagmites: 2, statue: 1 },
        clusters: [{ middle: 'barrel', around: ['box'], most: 1 }],
        floor: { mushrooms: 3, pebbles: 3, litter: 1, stalactites: 2 }
    },
    magic: {
        focal: { glow_crystal: 3, obelisk: 3, bookstand: 1 },
        walls: { glow_crystal: 2, bookshelf: 2, statue: 2, candelabrum: 2, obelisk: 1, alchemy_table: 1 },
        clusters: [{ middle: 'obelisk', around: ['glow_crystal'], most: 1 }, { middle: 'bookstand', around: ['candelabrum'], most: 1 }],
        floor: { candles: 4, papers: 3, rug: 1 },
        pillars: true
    },
    cave: {
        focal: { cave_pillar: 4, boulder: 2, stalagmites: 2 },
        walls: { stalagmites: 5, boulder: 4, cave_pillar: 1, roots: 1 },
        clusters: [{ middle: 'stalagmites', around: ['stalagmites'], most: 1 }, { middle: 'cave_pillar', around: ['stalagmites'], most: 1 }, { middle: 'boulder', around: [], most: 0 }],
        floor: { pebbles: 5, stalactites: 6, mushrooms: 2, debris: 1, bones: 1 }
    },
    ruin: {
        focal: { broken_pillar: 4, statue: 1 },
        walls: { broken_pillar: 3, boulder: 3, crate: 1, urn: 1, bench: 1 },
        clusters: [{ middle: 'broken_pillar', around: ['boulder'], most: 1 }, { middle: 'boulder', around: [], most: 0 }],
        floor: { debris: 6, pebbles: 4, webs: 3, skeleton: 1 },
        pillars: true
    },
    way: {
        focal: { statue: 3, brazier: 3, obelisk: 1 },
        walls: { statue: 2, brazier: 2, crate: 2, barrel: 2, banner: 1, bench: 1, urn: 1 },
        clusters: [{ middle: 'crate', around: ['barrel'], most: 1 }],
        floor: { debris: 2, litter: 2, bones: 2, webs: 2, pebbles: 2 },
        pillars: true
    }
} satisfies Record<string, Theme>;

export type ThemeId = keyof typeof THEMES;
export const themeOf = (id: ThemeId): Theme => THEMES[id];

const BY_NEED: Record<DungeonNeed, ThemeId> = {
    shelter: 'living', sleep: 'sleep', food: 'kitchen', water: 'water', cooking: 'kitchen', waste: 'kitchen',
    defense: 'guard', warning: 'guard', storage: 'store', crafting: 'works', worship: 'worship', leadership: 'leader',
    treasure: 'treasure', animals: 'beasts', mining: 'mine', farming: 'growing', trade: 'store', healing: 'sleep',
    magic: 'magic', research: 'study', burial: 'burial', ritual: 'ritual', reproduction: 'sleep', transport: 'way', prisoners: 'prison'
};
/** Rooms whose name says more than the need they answer. */
const BY_PART: Record<string, ThemeId> = {
    laboratory_d: 'laboratory', enchanting_room: 'magic', assay_room: 'laboratory', embalming_room: 'laboratory', orrery: 'study',
    broken_machine: 'works', collapse: 'ruin', ruins_d: 'ruin', toppled_colonnade: 'ruin', tumbled_gate: 'ruin', fallen_hall: 'ruin',
    collapsed_stair: 'ruin', ancient_battlefield: 'burial', refuse_pit: 'kitchen', nest: 'beasts', nesting_ruin: 'beasts', den: 'beasts',
    timbered_drift: 'mine', winding_room: 'mine', warehouse_d: 'store', kennels: 'beasts', mews: 'beasts', granary_d: 'store'
};
/** Rock that nobody built: what it is for shows less than that it is a cave. */
const WILD = new Set(['hollow']);
/** Of what a room in the open rock was, this still shows. */
const SHOWS_IN_ROCK = new Set<ThemeId>(['kitchen', 'burial', 'mine', 'beasts', 'growing', 'ruin', 'sleep']);

/** What a room looks like: by what it is called, what it was for, and how it was cut. */
export const themeFor = (room: { part: string; family?: string; need?: DungeonNeed; ruined?: boolean; natural: boolean }): ThemeId => {
    if (room.ruined) return room.natural ? 'cave' : 'ruin';
    const named = BY_PART[room.part] ?? (room.need ? BY_NEED[room.need] : undefined);
    /* A hollow that somebody has faced with stone since is no cave any more, and its walls say so. */
    if (room.family && WILD.has(room.family) && room.natural) return named && SHOWS_IN_ROCK.has(named) ? named : 'cave';
    return named ?? (room.natural ? 'cave' : 'ruin');
};

/** What those who live there leave wherever they are: on the floor, and along the walls. */
const LEFT_BY: Record<string, { floor: Often; walls: Often; clusters?: Cluster[] }> = {
    nobody: { floor: { webs: 4, debris: 3, bones: 2, mushrooms: 1 }, walls: { boulder: 1, broken_pillar: 1 } },
    beasts: { floor: { bones: 7, straw_mats: 1, webs: 2 }, walls: { bone_heap: 3 } },
    kobolds: { floor: { litter: 4, bones: 2, pebbles: 2 }, walls: { crate: 2, tool_rack: 1, box: 2 }, clusters: [fire] },
    goblins: { floor: { litter: 4, bones: 4, straw_mats: 2 }, walls: { crate: 2, sacks: 2, bone_heap: 1 }, clusters: [fire, { middle: 'cook_spit', around: ['bedroll', 'bedroll'], most: 2 }] },
    bandits: { floor: { litter: 4, straw_mats: 2 }, walls: { crate: 2, barrel: 3, trunk: 2 }, clusters: [fire, seat] },
    orcs: { floor: { bones: 3, litter: 3 }, walls: { armor_stand: 2, banner: 2, trophy: 2, barrel: 1 }, clusters: [fire, { middle: 'cauldron', around: ['bench'], most: 1 }] },
    fungal: { floor: { mushrooms: 8, mushroom_bed: 2, webs: 1 }, walls: { fungus: 3, giant_mushroom: 1 } },
    cult: { floor: { candles: 5, bones: 1 }, walls: { candelabrum: 2, banner: 2, idol: 1 } },
    delvers: { floor: { props: 1, pebbles: 2, debris: 1 }, walls: { tool_rack: 1, ore_bin: 1, statue: 1 } },
    undead: { floor: { bones: 5, skeleton: 4, webs: 3, candles: 1 }, walls: { urn: 2, tomb: 1, bone_heap: 1 } },
    aberrant: { floor: { webs: 2, skeleton: 2, mushrooms: 2 }, walls: { glow_crystal: 2, idol: 1 } }
};
export const leftBy = (resident: Resident | null | undefined): { floor: Often; walls: Often; clusters?: Cluster[] } =>
    LEFT_BY[resident?.id ?? 'nobody'] ?? LEFT_BY.nobody;

/** What a passage has in it now and then, by what the place was cut for. `natural`: its walls are bare rock. */
export const alongPassages = (origin: Origin, natural: boolean): Often =>
    origin.id === 'mine' ? { props: 8, pebbles: 4, debris: 2, litter: 1 }
        : natural ? { stalactites: 5, pebbles: 5, mushrooms: 3, bones: 2, webs: 1 }
            : { debris: 3, webs: 3, bones: 2, litter: 2, skeleton: 1, candles: 1, pebbles: 2 };
