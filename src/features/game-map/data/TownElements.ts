/**
 * The things a town is made of.
 *
 * A settlement used to be a lattice of identical boxes, which read as a spreadsheet rather
 * than a place. This is the catalogue the generator draws from instead: an inn is a
 * different shape from a stable, holds a different person, and puts different things on its
 * floor.
 *
 * ## What makes a part distinct
 *
 * Four things, and a part is only worth adding if it varies at least two of them:
 *
 * 1. **Footprint** — a granary is deep, a market row is wide and shallow.
 * 2. **Who is inside** — the role decides what they say and what they are doing there.
 * 3. **What is on the floor** — a smithy has goods, a chapel does not.
 * 4. **Whether it is a building at all** — a fountain, a well or a garden is an *open*
 *    feature. Those are what stop a town being solid blocks with lanes between them.
 *
 * ## Charter constraints
 *
 * - **Never a maze.** Parts sit on the street lattice, so connectivity is still guaranteed
 *   by construction rather than by search (see `CityGeneration`).
 * - **Safe ground.** Nothing here places a `spawn_point`. A town is where you regroup.
 * - **In-game clarity.** Every part is recognisable from its shape and its occupant. A
 *   player should be able to say "that is the smithy" without a legend.
 */

import { footprintOf } from './town/TownTemplates';
import { FamilyQuery, kinOf } from './town/Families';
/*
 * The part types moved to `town/Part.ts` when the catalogue outgrew one file, and are
 * re-exported here so every existing importer keeps working unchanged.
 */
export type { TownCategory, TownPartKind, TownPartSpec } from './town/Part';
import type { TownPartSpec } from './town/Part';
import { FOUNDING_PARTS } from './town/parts/Founding';
import { RESOURCE_PARTS, FARM_PARTS } from './town/parts/Land';
import { CRAFT_PARTS, SHOP_PARTS } from './town/parts/Trades';
import {
    GOVERNMENT_PARTS, GUILD_PARTS, SAFETY_PARTS, DEFENCE_PARTS
} from './town/parts/Public';
import {
    LEARNING_PARTS, FAITH_PARTS, ARCANE_PARTS, LEISURE_PARTS
} from './town/parts/Minds';
import {
    TRANSPORT_PARTS, INFRASTRUCTURE_PARTS, HOME_PARTS
} from './town/parts/Ways';

/**
 * A part, with the footprint its drawings actually occupy.
 *
 * The bounds used to be four numbers written next to the description, and the generator drew
 * a rectangle somewhere inside them. Now the *drawings* are the buildings, so the bounds are
 * measured off them (`footprintOf`) rather than asserted beside them — one fewer pair of
 * numbers that can drift apart from what they claim to describe.
 */
export interface TownPart extends TownPartSpec {
    minWidth: number;
    maxWidth: number;
    minHeight: number;
    maxHeight: number;
    /** Other parts whose designs this one may borrow. Resolved from `family`. */
    kin: string[];
}

/** What to ask the element library for, when looking for a part's designs. */
export const designQuery = (part: TownPartSpec & { kin?: string[] }): FamilyQuery => ({
    kin: part.kin ?? kinOf(part.family),
    family: part.family,
    sizeClass: part.sizeClass
});


/**
 * The catalogue, assembled.
 *
 * The seventy-six above are the founding set — the parts written while the generator was
 * being built, which is why they live in the same file as the type that describes them.
 * Everything after is §5's remaining categories, one module per heading in `town/parts/`.
 *
 * Split rather than appended because a single array of two hundred entries is a file
 * nobody reads, and because the modules are the units that actually get worked on: the
 * question "what does this settlement do about the dead" is answered in one place.
 *
 * Order within the array is not read anywhere — the pressure model sorts by need — so the
 * grouping is purely for people.
 */
const PART_SPECS: TownPartSpec[] = [
    ...FOUNDING_PARTS,
    ...RESOURCE_PARTS, ...FARM_PARTS,
    ...CRAFT_PARTS, ...SHOP_PARTS,
    ...GOVERNMENT_PARTS, ...GUILD_PARTS, ...SAFETY_PARTS, ...DEFENCE_PARTS,
    ...LEARNING_PARTS, ...FAITH_PARTS, ...ARCANE_PARTS, ...LEISURE_PARTS,
    ...TRANSPORT_PARTS, ...INFRASTRUCTURE_PARTS, ...HOME_PARTS
];

/**
 * The catalogue, with each part's footprint measured from its drawings.
 *
 * Throws rather than skipping if a part has no designs. A part with none would be weighted,
 * described, and completely unplaceable — the sort of thing that shows up as "why does no
 * town ever have a bathhouse" six months later.
 */
/**
 * The catalogue, with each part's footprint measured off the drawings it can actually use.
 *
 * Measured rather than declared, and measured across the *family* as well as the part, or a
 * part with no drawings of its own — a manor, a temple — would have no footprint and the
 * generator would never offer it a plot.
 */
export const TOWN_PARTS: TownPart[] = PART_SPECS.map(spec => {
    const kin = kinOf(spec.family);
    const footprint = footprintOf(spec.id, { kin, sizeClass: spec.sizeClass });
    if (!footprint) {
        throw new Error(`Town part "${spec.id}" has no designs in TownTemplates`);
    }
    return { ...spec, ...footprint, kin };
});

export const TOWN_PARTS_BY_ID = new Map(TOWN_PARTS.map(part => [part.id, part]));

/** Parts with at least one design that fits a plot of this size. */
export const partsFitting = (width: number, height: number): TownPart[] =>
    TOWN_PARTS.filter(part => part.minWidth <= width && part.minHeight <= height);

/** Every distinct occupation a town can contain, for the NPC generator. */
export const TOWN_ROLES: string[] = [
    ...new Set(TOWN_PARTS.map(part => part.role).filter((role): role is string => !!role))
];
