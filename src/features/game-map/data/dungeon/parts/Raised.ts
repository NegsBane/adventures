/**
 * Places built upward, and places that fell down.
 *
 * Towers, canopy holds and ruins — the three origins added for §11's themed dungeons that are
 * about **height** rather than depth. A tower is eight rooms to a floor and stacks; a ruin is
 * what a hall looks like when the roof has been off it for a century.
 *
 * ## Why these are parts rather than a separate generator
 *
 * The temptation with "tower dungeons" is to build a second dungeon generator that goes up.
 * It is the wrong shape: the slot graph, the era ledger, the construction pass and the
 * resident pass all work perfectly well on a place whose floors happen to be above each other
 * rather than below, and `Origin.roomsPerFloor` already says *how many rooms before you have
 * to change level*. A tower is `roomsPerFloor: 8`. What it needed was **things to put in it**,
 * which is this file.
 *
 * ## Depth bias reads the other way here
 *
 * A tower's grand rooms are at the top and its stores are at the bottom, so `depthBias` on a
 * solar or an orrery is negative — "this is an upper floor" — while a tower's undercroft is
 * positive. The field never knew which direction a place stacks and does not need to: deeper
 * into a dungeon and further up a tower are the same journey, which is *further from the way
 * out*.
 */

import { DungeonPart } from '../DungeonParts';

/** Stair towers, wizards' towers and the halls people build in branches. */
export const TOWER_PARTS: DungeonPart[] = [
    {
        id: 'stair_landing',
        name: 'Stair Landing',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'small',
        weight: 9,
        depthBias: 0,
        need: 'transport',
        description: 'Wide enough for two to pass, and no wider. Somebody planned that.'
    },
    {
        id: 'watch_deck',
        name: 'Watch Deck',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'medium',
        weight: 8,
        depthBias: -0.3,
        need: 'warning',
        description: 'Open on three sides, and you can see weather coming an hour off.'
    },
    {
        id: 'signal_room',
        name: 'Signal Room',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'small',
        weight: 6,
        depthBias: -0.25,
        need: 'warning',
        description: 'Shuttered lamps on a rack, and a code nobody alive reads.'
    },
    {
        id: 'arrow_gallery',
        name: 'Arrow Gallery',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'medium',
        weight: 7,
        depthBias: -0.15,
        need: 'defense',
        description: 'Slits at shoulder height down one wall, and a draught down the other.'
    },
    {
        id: 'solar',
        name: 'Solar',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'large',
        weight: 5,
        depthBias: -0.35,
        need: 'leadership',
        description: 'The warm room, at the top, where the household actually lived.'
    },
    {
        id: 'bell_chamber',
        name: 'Bell Chamber',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'medium',
        weight: 5,
        depthBias: -0.3,
        need: 'warning',
        description: 'The rope still hangs. Do not.'
    },
    {
        id: 'mews',
        name: 'Mews',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 6,
        depthBias: -0.2,
        need: 'animals',
        description: 'Perches, droppings, and a smell of feathers and old meat.'
    },
    {
        id: 'orrery',
        name: 'Orrery',
        kind: 'chamber',
        family: 'study',
        sizeClass: 'large',
        weight: 4,
        depthBias: -0.25,
        need: 'research',
        environment: { crystal: 1.8 },
        description: 'Brass spheres on brass arms, and something still turning slowly.'
    },
    {
        id: 'observatory',
        name: 'Observatory',
        kind: 'chamber',
        family: 'study',
        sizeClass: 'medium',
        weight: 5,
        depthBias: -0.35,
        need: 'research',
        description: 'A hole cut in the roof on purpose, and a chair under it.'
    },
    {
        id: 'undercroft',
        name: 'Undercroft',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'large',
        weight: 8,
        depthBias: 0.2,
        need: 'storage',
        description: 'Everything heavy, at the bottom, where it did not have to be carried far.'
    },
    {
        id: 'hoist_platform',
        name: 'Hoist Platform',
        kind: 'hall',
        family: 'shaft',
        weight: 7,
        depthBias: 0.1,
        need: 'transport',
        description: 'A winch, a hole, and a rope worn shiny in one place.'
    },
    {
        id: 'curtain_gallery',
        name: 'Curtain Gallery',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'large',
        weight: 6,
        depthBias: -0.1,
        need: 'defense',
        description: 'A walk along the top of the wall, roofed against nothing but rain.'
    },
    {
        id: 'canopy_walk',
        name: 'Canopy Walk',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'medium',
        weight: 6,
        depthBias: -0.2,
        need: 'transport',
        environment: { roots: 2.4, fungi: 1.3 },
        description: 'Rope and plank, a long way up, and it moves when you do.'
    },
    {
        id: 'branch_hall',
        name: 'Branch Hall',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 6,
        depthBias: -0.1,
        need: 'shelter',
        environment: { roots: 2.8, fungi: 1.4 },
        fill: 'roots',
        description: 'A limb thick enough to build on, and somebody did.'
    }
];

/** What a place looks like once the roof has been off it for a hundred years. */
export const RUIN_PARTS: DungeonPart[] = [
    {
        id: 'fallen_hall',
        name: 'Fallen Hall',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 9,
        depthBias: 0,
        environment: { roots: 1.6, water: 1.3 },
        description: 'It was a hall. Most of it still is, from the knees down.'
    },
    {
        id: 'toppled_colonnade',
        name: 'Toppled Colonnade',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'large',
        weight: 7,
        depthBias: -0.1,
        need: 'transport',
        description: 'Every column on the left still standing, every one on the right not.'
    },
    {
        id: 'silted_court',
        name: 'Silted Court',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 7,
        depthBias: 0.1,
        need: 'shelter',
        environment: { water: 1.8, roots: 1.4 },
        description: 'Open to the sky once. The sky has been filling it in ever since.'
    },
    {
        id: 'overgrown_court',
        name: 'Overgrown Court',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 7,
        depthBias: -0.15,
        environment: { roots: 2.6, fungi: 1.8 },
        fill: 'roots',
        description: 'Paving under it somewhere, and a tree that disagrees.'
    },
    {
        id: 'cracked_cistern',
        name: 'Cracked Cistern',
        kind: 'chamber',
        family: 'water',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0.15,
        need: 'water',
        environment: { water: 2.0 },
        description: 'Held water for four hundred years and gave up in one winter.'
    },
    {
        id: 'buried_stair',
        name: 'Buried Stair',
        kind: 'hall',
        family: 'shaft',
        weight: 7,
        depthBias: 0.2,
        need: 'transport',
        description: 'Goes down further than it has been dug out. Somebody stopped digging.'
    },
    {
        id: 'tumbled_gate',
        name: 'Tumbled Gate',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'medium',
        weight: 6,
        depthBias: -0.3,
        need: 'defense',
        description: 'The hinges are still in the stone. Nothing else is.'
    },
    {
        id: 'root_split_hall',
        name: 'Root-Split Hall',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0,
        environment: { roots: 3.0 },
        fill: 'roots',
        description: 'A root came through the wall a century ago and has not stopped.'
    },
    {
        id: 'nesting_ruin',
        name: 'Nesting Ruin',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 7,
        depthBias: 0,
        need: 'reproduction',
        description: 'Something moved into the wreckage and improved it, by its own lights.'
    },
    {
        id: 'shattered_vault',
        name: 'Shattered Vault',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'large',
        weight: 5,
        depthBias: 0.2,
        need: 'treasure',
        description: 'Opened from the outside, a long time ago, by somebody in a hurry.'
    },
    {
        id: 'weathered_shrine',
        name: 'Weathered Shrine',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'small',
        weight: 6,
        depthBias: -0.1,
        need: 'worship',
        environment: { roots: 1.4 },
        description: 'The face on it has gone smooth. It is still obviously a face.'
    }
];
