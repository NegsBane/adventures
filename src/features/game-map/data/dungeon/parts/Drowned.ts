/**
 * What sank, and what opens onto somewhere else.
 *
 * The wreck and the portal nexus — two of §11's themed dungeons, and the two that are least
 * like a hole in the ground. A wreck is a *building* the sea has got into; a nexus is a set of
 * rooms whose most important feature is not in the room.
 *
 * ## The wreck is the reason `roomsPerFloor` is nine
 *
 * A ship's decks are floors and they are small ones, so a wreck stacks the way a tower does.
 * Everything in the first half of this file is drawn from the `chamber` and `works` pools
 * because that is what a ship's interior is: a room with a low roof and things lashed to the
 * walls. The sea is in the environment vector rather than in the shapes.
 *
 * ## The portals do not move anybody yet
 *
 * A `portal` part already existed and is what it sounds like. These are the rooms a place
 * built *around* portals would have — the anchor stones, the sigil floors, the room where the
 * thing went wrong. Whether stepping onto one takes the party somewhere is a question for the
 * generator's connection graph rather than for the catalogue, and the catalogue should not
 * wait on it: a nexus full of dead sigils is a place worth walking through either way.
 */

import { DungeonPart } from '../DungeonParts';

/** A ship the water got into, and the water around it. */
export const WRECK_PARTS: DungeonPart[] = [
    {
        id: 'hold_d',
        name: 'Hold',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'large',
        weight: 9,
        depthBias: 0.2,
        need: 'storage',
        environment: { water: 2.0 },
        description: 'Everything that was worth the voyage, still lashed down, still here.'
    },
    {
        id: 'orlop',
        name: 'Orlop',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'medium',
        weight: 7,
        depthBias: 0.25,
        need: 'sleep',
        environment: { water: 1.8 },
        description: 'Too low to stand in, and they slept forty here.'
    },
    {
        id: 'cabin_d',
        name: 'Great Cabin',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'medium',
        weight: 6,
        depthBias: -0.2,
        need: 'leadership',
        environment: { water: 1.4 },
        description: 'Windows across the stern, all of them broken inward.'
    },
    {
        id: 'capstan_room',
        name: 'Capstan Room',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'medium',
        weight: 6,
        depthBias: -0.1,
        need: 'transport',
        description: 'Bars still in it, as if the watch stepped away for a moment.'
    },
    {
        id: 'bilge',
        name: 'Bilge',
        kind: 'chamber',
        family: 'water',
        sizeClass: 'medium',
        weight: 7,
        depthBias: 0.35,
        need: 'waste',
        environment: { water: 2.8, fungi: 1.6 },
        fill: 'water',
        description: 'The lowest part, where everything ends up and nothing was ever cleaned.'
    },
    {
        id: 'gun_deck',
        name: 'Gun Deck',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'large',
        weight: 7,
        depthBias: 0,
        need: 'defense',
        description: 'One long room the width of the ship, and ports down both sides.'
    },
    {
        id: 'silted_hold',
        name: 'Silted Hold',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 6,
        depthBias: 0.3,
        environment: { water: 2.4 },
        description: 'Half full of the seabed, and the other half of what floated up.'
    },
    {
        id: 'kelp_hall',
        name: 'Kelp Hall',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 6,
        depthBias: 0.15,
        environment: { water: 2.6, fungi: 2.0, roots: 1.6 },
        description: 'It came in through the hole and made itself comfortable.'
    },
    {
        id: 'tide_pool',
        name: 'Tide Pool',
        kind: 'chamber',
        family: 'water',
        sizeClass: 'small',
        weight: 6,
        depthBias: 0.1,
        need: 'water',
        environment: { water: 2.6 },
        fill: 'water',
        description: 'Fills twice a day, and something in it has learned the timetable.'
    },
    {
        id: 'drowned_gallery',
        name: 'Drowned Gallery',
        kind: 'hall',
        family: 'flow',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0.3,
        need: 'transport',
        environment: { water: 3.0 },
        fill: 'water',
        description: 'Chest deep the whole way, and cold enough to count the steps.'
    }
];

/** Rooms built around a way through to somewhere else. */
export const PORTAL_PARTS: DungeonPart[] = [
    {
        id: 'portal_hall',
        name: 'Portal Hall',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'large',
        weight: 6,
        depthBias: 0.1,
        need: 'transport',
        environment: { crystal: 2.0, gas: 1.4 },
        description: 'Arches round the walls, and not one of them is a doorway.'
    },
    {
        id: 'sigil_floor',
        name: 'Sigil Floor',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0.15,
        need: 'ritual',
        environment: { crystal: 1.8 },
        description: 'The whole floor is the work. Try not to stand on the middle of it.'
    },
    {
        id: 'anchor_stone',
        name: 'Anchor Stone',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 6,
        depthBias: 0.2,
        need: 'magic',
        environment: { crystal: 2.4 },
        fill: 'crystal',
        description: 'One stone, chained, and the chains are the part that is warm.'
    },
    {
        id: 'mirror_room',
        name: 'Mirror Room',
        kind: 'chamber',
        family: 'study',
        sizeClass: 'medium',
        weight: 5,
        depthBias: 0.2,
        need: 'magic',
        environment: { crystal: 1.8 },
        description: 'Six of them, facing each other, and your reflection is a half-step slow.'
    },
    {
        id: 'waystone_ring',
        name: 'Waystone Ring',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 5,
        depthBias: 0,
        need: 'transport',
        environment: { crystal: 2.0, roots: 1.3 },
        description: 'Nine stones standing where nine stones were put, and one gap.'
    },
    {
        id: 'null_chamber',
        name: 'Null Chamber',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'medium',
        weight: 4,
        depthBias: 0.3,
        need: 'magic',
        description: 'Nothing works in here. That is what it is for, and it still works.'
    },
    {
        id: 'echo_room',
        name: 'Echo Room',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 5,
        depthBias: 0.25,
        environment: { crystal: 1.6, gas: 1.4 },
        description: 'What you say comes back wrong, and a little later than it should.'
    },
    {
        id: 'binding_circle',
        name: 'Binding Circle',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'medium',
        weight: 5,
        depthBias: 0.3,
        need: 'ritual',
        environment: { crystal: 1.6, gas: 1.6 },
        description: 'Whatever it was for is either still in it or no longer anywhere.'
    },
    {
        id: 'planar_scar',
        name: 'Planar Scar',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 4,
        depthBias: 0.4,
        need: 'magic',
        environment: { crystal: 2.2, gas: 2.0, lava: 1.3 },
        description: 'The rock stops being rock for about a yard, and then starts again.'
    }
];
