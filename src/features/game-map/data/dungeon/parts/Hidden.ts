/**
 * What was meant not to be found, and what grew over what was.
 *
 * The vault and the sunken grove — the last two of §11's themed origins, and the two halves of
 * *hidden*: one built to keep people out and one that simply closed over.
 *
 * ## These are the rooms a secret is worth having for
 *
 * `Secrets.ts` decides which doors are hidden and how hard they are to notice. It does not
 * decide what is behind them, and a hidden door onto an ordinary storeroom is a mechanic
 * rather than a discovery. The strong rooms, caches and priest holes below are the other half
 * of that: somewhere worth the wall coming down.
 *
 * They are ordinary parts, weighted low. A secret is rare because the *door* is rare, not
 * because the rooms are — which means a vault dungeon can be full of strong rooms with plain
 * doors on them, and that is a perfectly good vault.
 */

import { DungeonPart } from '../DungeonParts';

/** Rooms worth putting a hidden door on. */
export const SECRET_PARTS: DungeonPart[] = [
    {
        id: 'strong_room',
        name: 'Strong Room',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'medium',
        weight: 6,
        depthBias: 0.25,
        need: 'treasure',
        environment: { water: 0.6 },
        description: 'One door, no windows, and the walls are twice the thickness of the others.'
    },
    {
        id: 'cache',
        name: 'Cache',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 6,
        depthBias: 0.2,
        need: 'storage',
        description: 'Somebody put something here meaning to come back for it.'
    },
    {
        id: 'priest_hole',
        name: 'Priest Hole',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.1,
        need: 'shelter',
        description: 'Room for one person to be very still for a long time.'
    },
    {
        id: 'counting_room',
        name: 'Counting Room',
        kind: 'chamber',
        family: 'study',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.15,
        need: 'treasure',
        description: 'A table, a ledger, and a slot in the wall that only goes one way.'
    },
    {
        id: 'oubliette_d',
        name: 'Oubliette',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.35,
        need: 'prisoners',
        description: 'The only way in is the only way out, and it is above you.'
    },
    {
        id: 'spy_gallery',
        name: 'Spy Gallery',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0,
        need: 'warning',
        description: 'Runs behind three rooms, with a hole into each at eye height.'
    },
    {
        id: 'blind_passage',
        name: 'Blind Passage',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'small',
        weight: 6,
        depthBias: 0.1,
        need: 'transport',
        description: 'Goes forty feet and stops. Whatever it was for is on the other side.'
    },
    {
        id: 'lever_room',
        name: 'Lever Room',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.15,
        need: 'defense',
        description: 'Four levers, unlabelled, and no way to see what any of them does.'
    },
    {
        id: 'trapped_gallery',
        name: 'Trapped Gallery',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'medium',
        weight: 5,
        depthBias: 0.2,
        need: 'defense',
        description: 'The flagstones are not all the same size, and that is on purpose.'
    },
    {
        id: 'false_floor_room',
        name: 'False Floor',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'medium',
        weight: 5,
        depthBias: 0.25,
        need: 'defense',
        description: 'It sounds wrong underfoot in the middle and right everywhere else.'
    }
];

/** What the forest did to the floor of a valley. */
export const GROVE_PARTS: DungeonPart[] = [
    {
        id: 'thicket_hall',
        name: 'Thicket Hall',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 8,
        depthBias: -0.2,
        need: 'shelter',
        environment: { roots: 2.8, fungi: 1.6 },
        fill: 'roots',
        description: 'Standing room only, and only where something has been through before.'
    },
    {
        id: 'bramble_run',
        name: 'Bramble Run',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'small',
        weight: 7,
        depthBias: -0.15,
        need: 'transport',
        environment: { roots: 2.6 },
        fill: 'roots',
        description: 'A tunnel through it at knee height, kept open by something low.'
    },
    {
        id: 'hollow_trunk',
        name: 'Hollow Trunk',
        kind: 'chamber',
        family: 'shaft',
        weight: 6,
        depthBias: 0,
        need: 'shelter',
        environment: { roots: 3.0, fungi: 1.8 },
        description: 'Dead for a century and still standing, and roomy inside.'
    },
    {
        id: 'mycelium_vault',
        name: 'Mycelium Vault',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 6,
        depthBias: 0.2,
        environment: { fungi: 3.0, roots: 1.8 },
        fill: 'fungus',
        description: 'The walls are one organism and it has been here longer than the wood.'
    },
    {
        id: 'sap_well',
        name: 'Sap Well',
        kind: 'chamber',
        family: 'water',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.1,
        need: 'food',
        environment: { roots: 2.4, fungi: 1.4 },
        description: 'Something opened the bark and something else keeps it open.'
    },
    {
        id: 'pollen_hall',
        name: 'Pollen Hall',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 5,
        depthBias: -0.1,
        environment: { fungi: 2.4, gas: 1.8, roots: 1.6 },
        description: 'Gold in the air the whole time, and it does not settle.'
    },
    {
        id: 'beast_trail',
        name: 'Beast Trail',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'small',
        weight: 7,
        depthBias: 0,
        need: 'animals',
        environment: { roots: 2.0 },
        description: 'Worn smooth by something that comes this way often and is not small.'
    },
    {
        id: 'seed_vault',
        name: 'Seed Vault',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.1,
        need: 'farming',
        environment: { roots: 2.0, fungi: 1.4 },
        description: 'Sorted, labelled, and every one of them still viable.'
    },
    {
        id: 'canopy_gap',
        name: 'Canopy Gap',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'medium',
        weight: 6,
        depthBias: -0.3,
        environment: { roots: 2.2 },
        description: 'Light comes down here, which is why everything in it is a different colour.'
    },
    {
        id: 'thorn_gate',
        name: 'Thorn Gate',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'small',
        weight: 5,
        depthBias: -0.1,
        need: 'defense',
        environment: { roots: 2.8 },
        fill: 'roots',
        description: 'Grown across the way deliberately, by somebody who knew what grows.'
    }
];
