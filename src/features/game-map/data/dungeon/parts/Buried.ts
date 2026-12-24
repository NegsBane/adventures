/**
 * The cold, the hot, and the places built for the dead.
 *
 * Necropolis, ice cave and volcanic vent, plus the mine workings that `mine` always implied
 * and never had rooms for. Three of §11's themed dungeons, and the three where the
 * **environment pressure** does most of the work: a rime chamber wants `cold: 5` the way a
 * magma gallery wants `lava: 5`, and both are ordinary rooms anywhere else.
 *
 * ## Why so many of these insist on their fill
 *
 * `Environment.fillFor` decides what a drawing's `~` becomes for a whole floor at once, which
 * is right and is what lets one set of sketches serve six of §11's kinds. It is the wrong
 * answer for a room whose *name* is a claim about the substance — nothing is ever impossible
 * in this generator, so a magma gallery can be cut on a floor with no heat in it, which is a
 * fine surprise right up until the room called a magma gallery is full of water.
 *
 * So the rooms that make a claim carry `fill`, and the rooms that do not — a drift, a cell, a
 * sorting floor — take whatever this place has.
 */

import { DungeonPart } from '../DungeonParts';

/** Streets of the dead, and the rooms that serve them. */
export const CRYPT_PARTS: DungeonPart[] = [
    {
        id: 'grave_street',
        name: 'Grave Street',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'large',
        weight: 8,
        depthBias: 0.1,
        need: 'burial',
        description: 'Doors on both sides, all of them shut, all of them named.'
    },
    {
        id: 'mausoleum',
        name: 'Mausoleum',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'medium',
        weight: 8,
        depthBias: 0.1,
        need: 'burial',
        description: 'One family, several centuries, and room set aside for more.'
    },
    {
        id: 'charnel_pit',
        name: 'Charnel Pit',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0.25,
        need: 'burial',
        environment: { gas: 1.6 },
        description: 'Where the ones nobody paid for went. Deeper than it looks.'
    },
    {
        id: 'embalming_room',
        name: 'Embalming Room',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0.1,
        need: 'ritual',
        description: 'A sloped table with a channel round the edge, and jars on a shelf.'
    },
    {
        id: 'reliquary_d',
        name: 'Reliquary',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.2,
        need: 'treasure',
        description: 'Small boxes on small stands, and what is in them was a person.'
    },
    {
        id: 'catacomb_gallery',
        name: 'Catacomb Gallery',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'medium',
        weight: 8,
        depthBias: 0.3,
        need: 'burial',
        description: 'Shelves cut into both walls, floor to roof, occupied.'
    },
    {
        id: 'bone_stack',
        name: 'Bone Stack',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'medium',
        weight: 7,
        depthBias: 0.3,
        need: 'burial',
        description: 'Sorted by bone rather than by person. Somebody was thorough.'
    },
    {
        id: 'mourner_hall',
        name: 'Mourners\' Hall',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'large',
        weight: 6,
        depthBias: -0.1,
        need: 'worship',
        description: 'Benches facing a door that only ever opens one way.'
    },
    {
        id: 'sarcophagus_hall',
        name: 'Sarcophagus Hall',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'large',
        weight: 6,
        depthBias: 0.25,
        need: 'burial',
        description: 'Twelve of them in a row, and one of them is open.'
    },
    {
        id: 'ash_vault',
        name: 'Ash Vault',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 6,
        depthBias: 0.2,
        need: 'burial',
        description: 'Niches the size of a loaf, a thousand of them, most of them full.'
    },
    {
        id: 'watcher_cell',
        name: 'Watcher\'s Cell',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.1,
        need: 'defense',
        description: 'Somebody sat here for a living, facing the graves. For how long is the question.'
    }
];

/** Ice caves, and what keeps in them. */
export const ICE_PARTS: DungeonPart[] = [
    {
        id: 'ice_gallery',
        name: 'Ice Gallery',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'large',
        weight: 7,
        depthBias: -0.1,
        need: 'transport',
        environment: { cold: 2.8, lava: 0.3 },
        fill: 'ice',
        description: 'Blue the whole way down, and the light comes from somewhere behind it.'
    },
    {
        id: 'rime_chamber',
        name: 'Rime Chamber',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 7,
        depthBias: -0.1,
        environment: { cold: 3.0, lava: 0.2 },
        fill: 'ice',
        description: 'Everything in it has grown a coat, including whatever was moving.'
    },
    {
        id: 'frozen_store',
        name: 'Frozen Store',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0,
        need: 'storage',
        environment: { cold: 2.6 },
        description: 'Better than any cellar, and nothing in it has spoiled in eighty years.'
    },
    {
        id: 'melt_pool',
        name: 'Melt Pool',
        kind: 'chamber',
        family: 'water',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0.1,
        need: 'water',
        environment: { cold: 2.0, water: 2.0 },
        description: 'Warm enough here for it to be liquid, which raises a question.'
    },
    {
        id: 'glacier_crack',
        name: 'Glacier Crack',
        kind: 'hall',
        family: 'shaft',
        weight: 6,
        depthBias: 0.2,
        need: 'transport',
        environment: { cold: 2.8, lava: 0.2 },
        description: 'Narrow, deep, and it closes a little every year.'
    },
    {
        id: 'ice_bridge',
        name: 'Ice Bridge',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.15,
        need: 'transport',
        environment: { cold: 2.6 },
        fill: 'ice',
        description: 'It has held so far, which is all anybody can say for it.'
    },
    {
        id: 'cold_cell',
        name: 'Cold Cell',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.1,
        need: 'prisoners',
        environment: { cold: 2.4 },
        description: 'A door, a drain, and no way to get warm. That was the point.'
    },
    {
        id: 'frost_shrine',
        name: 'Frost Shrine',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0,
        need: 'worship',
        environment: { cold: 2.6 },
        description: 'Offerings left standing where they were set down, and still standing.'
    }
];

/** Where the mountain is still hot, and where it was dug for what was in it. */
export const DELVE_PARTS: DungeonPart[] = [
    {
        id: 'magma_gallery',
        name: 'Magma Gallery',
        kind: 'hall',
        family: 'flow',
        sizeClass: 'large',
        weight: 6,
        depthBias: 0.35,
        need: 'transport',
        environment: { lava: 3.0, water: 0.3, cold: 0.2 },
        fill: 'lava',
        description: 'A river of it, moving slowly, lighting the roof from underneath.'
    },
    {
        id: 'vent_chamber',
        name: 'Vent Chamber',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0.3,
        environment: { lava: 2.4, gas: 2.2, cold: 0.3 },
        description: 'The floor is warm through your boots and the air tastes of coins.'
    },
    {
        id: 'cinder_field',
        name: 'Cinder Field',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 6,
        depthBias: 0.25,
        environment: { lava: 2.2, water: 0.4 },
        description: 'Black grit over everything, and it crunches however carefully you walk.'
    },
    {
        id: 'slag_heap',
        name: 'Slag Heap',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0.1,
        need: 'crafting',
        environment: { lava: 1.6 },
        description: 'What was left after the metal came out. Glassy, and sharp everywhere.'
    },
    {
        id: 'ore_face',
        name: 'Ore Face',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 8,
        depthBias: 0.2,
        need: 'mining',
        environment: { crystal: 2.0 },
        description: 'Worked to here and abandoned. The seam carries on into the dark.'
    },
    {
        id: 'timbered_drift',
        name: 'Timbered Drift',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'small',
        weight: 9,
        depthBias: 0.15,
        need: 'mining',
        description: 'Props every six feet, and three of them are doing all the work.'
    },
    {
        id: 'flooded_drift',
        name: 'Flooded Drift',
        kind: 'hall',
        family: 'flow',
        sizeClass: 'medium',
        weight: 7,
        depthBias: 0.3,
        need: 'mining',
        environment: { water: 2.4 },
        description: 'Knee deep at the near end and nobody has measured the far one.'
    },
    {
        id: 'winding_room',
        name: 'Winding Room',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'medium',
        weight: 7,
        depthBias: -0.15,
        need: 'transport',
        description: 'The drum, the brake, and a rope going down into nothing.'
    },
    {
        id: 'sorting_floor',
        name: 'Sorting Floor',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'large',
        weight: 7,
        depthBias: -0.2,
        need: 'mining',
        description: 'Tables worn into hollows by forty years of the same hands.'
    },
    {
        id: 'assay_room',
        name: 'Assay Room',
        kind: 'chamber',
        family: 'study',
        sizeClass: 'small',
        weight: 5,
        depthBias: -0.1,
        need: 'research',
        description: 'A small furnace, small scales, and where the arguments happened.'
    },
    {
        id: 'powder_store',
        name: 'Powder Store',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.1,
        need: 'storage',
        environment: { water: 0.5 },
        description: 'Kept dry, kept apart, and kept a long way from any lamp.'
    }
];
