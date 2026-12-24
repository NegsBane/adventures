/**
 * Farm animals — the plan's *Farming & animals*, its animals.
 *
 * Hens live in a coop; sheep and pigs in a pen (fences and a gate round open ground, found as a
 * building is: `utils/Animals.ts`); cattle in a pen with a barn in it. They need no feed: a home
 * and a Farmhand are all they ask. What they give is what the overland's herds already give, by
 * exact catalogue name. Horses and mules are not farm animals: they are vehicles, bought only
 * (`party/types/Conveyance.ts`, `utils/Vehicles.ts`).
 *
 * Numbers are placeholders for balancing.
 */

export type AnimalKind = 'hens' | 'sheep' | 'cattle' | 'pigs';

export interface AnimalDef {
    id: AnimalKind;
    /** One of them, and several: *a hen*, *hens*. */
    one: string;
    name: string;
    /** Where it lives. */
    home: 'coop' | 'pen';
    /** A pen with a barn in it, besides. */
    barn?: boolean;
    /** Things one makes a day, tended by an ordinary Farmhand. */
    perDay: number;
    /** What each is, drawn by weight. */
    makes: Array<[string, number]>;
    /** What a drover or a shepherd asks for one, in copper. */
    price: number;
    /** How hard it is to tame from the overland (`utils/Taming.ts`), in the small numbers difficulties are written in. */
    tameDifficulty: number;
}

export const ANIMALS: Record<AnimalKind, AnimalDef> = {
    hens: {
        id: 'hens', one: 'a hen', name: 'Hens', home: 'coop', perDay: 0.8,
        makes: [['Farm-fresh Eggs', 6], ['Chicken', 1], ['Feathers', 2]], price: 300, tameDifficulty: 11
    },
    sheep: {
        id: 'sheep', one: 'a sheep', name: 'Sheep', home: 'pen', perDay: 0.5,
        makes: [['Wool', 4], ['Mutton', 1], ['Raw Hide', 1]], price: 1200, tameDifficulty: 13
    },
    cattle: {
        id: 'cattle', one: 'a cow', name: 'Cattle', home: 'pen', barn: true, perDay: 0.6,
        makes: [['Milk', 5], ['Beef', 1], ['Raw Hide', 1]], price: 3000, tameDifficulty: 15
    },
    pigs: {
        id: 'pigs', one: 'a pig', name: 'Pigs', home: 'pen', perDay: 0.4,
        makes: [['Pork Belly', 3], ['Lard', 2], ['Raw Hide', 1]], price: 1000, tameDifficulty: 13
    }
};

export const ANIMAL_KINDS = Object.keys(ANIMALS) as AnimalKind[];

export const isAnimalKind = (id: string | undefined): id is AnimalKind => !!id && id in ANIMALS;

/** Hens a coop keeps. */
export const COOP_ROOM = 6;
/** Open ground in a pen for each animal in it. */
export const PEN_TILES_EACH = 4;
/** Cattle a barn keeps. */
export const BARN_ROOM = 4;
/** Animals one Farmhand tends fully; past that, they give less. */
export const TENDED_EACH = 6;

/** A farm animal: kept by the party, or at a base (`Base.animals`, `Party.animals`). */
export interface Animal {
    id: string;
    kind: AnimalKind;
    /** The day it came: tamed, bought, or penned. */
    since: number;
}
