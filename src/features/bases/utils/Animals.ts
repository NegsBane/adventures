/**
 * Farm animals at a base — the plan's *Farming & animals*, its animals.
 *
 * ## Homes
 *
 * Hens live in a coop (`COOP_ROOM` each). Sheep, pigs and cattle live in pens: open ground fenced
 * in, with a gate, found as a building is (`Buildings.detectPens`), `PEN_TILES_EACH` tiles to
 * an animal; cattle want a barn in the pen as well (`BARN_ROOM` each). Room is counted across
 * the base (`roomFor`): a pen is a pen, whoever is in it.
 *
 * ## Penning
 *
 * An animal the party has, bought or tamed (`Party.animals`), is penned at a base where there is
 * room for its kind (`penRefusal`, `penAnimal`), as a vehicle is given: at the base, where it is.
 *
 * ## What they give
 *
 * Each day the base is caught up (`CatchUp.ts`), every animal with a home gives its kind's goods,
 * tended by the base's Farmhands (`tendAnimals`): stronger hands give more, and past
 * `TENDED_EACH` animals a hand they give less. They need no feed. With nobody tending them, or
 * with no home to be in (a fence broken, and the pen with it), they give nothing, and say why.
 *
 * Pure.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { createRng } from '../../../shared/utils/Rng';
import { Base } from '../types/Base';
import { ANIMALS, ANIMAL_KINDS, Animal, AnimalKind, BARN_ROOM, COOP_ROOM, PEN_TILES_EACH, TENDED_EACH } from '../data/Animals';
import { detectPens } from './Buildings';
import { layersOf, BASE_CHUNK_SIZE, parseKey } from './BaseTiles';
import { memberScore, moraleAt, staffOf } from './Roles';
import { moraleFactor } from './Morale';
import { storeItems, OVER_CAPACITY_RATE, capacityOf } from './Goods';
import { animalRate } from './Specializations';

/** Whole tiles of a recipe on the surface, where they stand. */
export const builtOf = (base: Base, recipe: string): Array<{ x: number; y: number }> => {
    const surface = layersOf(base).find(layer => layer.depth === 0);
    if (!surface) return [];
    return Object.entries(surface.chunks).flatMap(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        return Object.entries(chunk.tiles ?? {}).flatMap(([at, tile]) => {
            if (tile.state !== 'built' || tile.recipe !== recipe) return [];
            const local = parseKey(at);
            return [{ x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y }];
        });
    });
};

export interface Room {
    hens: number;
    /** Animals of any kind the pens hold together. */
    pens: number;
    /** Of those, cattle: the barns in pens. */
    cattle: number;
}

/** The room a base has for its animals (see the header). */
export const roomFor = (base: Base): Room => {
    const pens = detectPens(base, 0);
    const barns = builtOf(base, 'barn');
    const inPens = barns.filter(barn => pens.some(pen => pen.interior.some(at => at.x === barn.x && at.y === barn.y))).length;
    const open = pens.reduce((sum, pen) => sum + pen.interior.length - barns.filter(barn => pen.interior.some(at => at.x === barn.x && at.y === barn.y)).length, 0);
    const penRoom = Math.floor(open / PEN_TILES_EACH);
    return { hens: builtOf(base, 'coop').length * COOP_ROOM, pens: penRoom, cattle: Math.min(penRoom, inPens * BARN_ROOM) };
};

/** How many of each kind the base keeps. */
export const countsOf = (animals: Animal[]): Record<AnimalKind, number> =>
    Object.fromEntries(ANIMAL_KINDS.map(kind => [kind, animals.filter(one => one.kind === kind).length])) as Record<AnimalKind, number>;

/** How many of each kind have a home, by the room there is: hens in coops, then cattle, then the rest, in the pens. */
export const housed = (base: Base): Record<AnimalKind, number> => {
    const room = roomFor(base);
    const count = countsOf(base.animals ?? []);
    const cattle = Math.min(count.cattle, room.cattle);
    let pens = room.pens - cattle;
    const sheep = Math.min(count.sheep, Math.max(0, pens));
    pens -= sheep;
    const pigs = Math.min(count.pigs, Math.max(0, pens));
    return { hens: Math.min(count.hens, room.hens), cattle, sheep, pigs };
};

/** Why an animal cannot be penned at a base, or `null`: at the base, with room for its kind. */
export const penRefusal = (base: Base, kind: AnimalKind, here: boolean): string | null => {
    const def = ANIMALS[kind];
    if (!here) return `The party has to be at ${base.name} to pen ${def.one} there.`;
    const room = roomFor(base);
    const count = countsOf(base.animals ?? []);
    if (def.home === 'coop') {
        return count.hens < room.hens ? null : `${base.name} needs a coop with room: each keeps ${COOP_ROOM} hens.`;
    }
    const inPens = count.sheep + count.pigs + count.cattle;
    if (inPens >= room.pens) return `${base.name} needs a pen with room: fences and a gate round open ground, ${PEN_TILES_EACH} tiles to an animal.`;
    if (def.barn && count.cattle >= room.cattle) return `Cattle want a barn in their pen: each keeps ${BARN_ROOM}.`;
    return null;
};

/** An animal penned at a base: in its record. The party loses it (the caller's part). */
export const penAnimal = (base: Base, animal: Animal, day: number): Base =>
    ({ ...base, animals: [...(base.animals ?? []), { ...animal, since: day }] });

export interface Tended {
    base: Base;
    made: Map<string, number>;
    /** Why the animals gave less, or nothing, if they did. */
    note: string | null;
}

/**
 * The animals over the days from `from` to `to`: what each housed one gives, tended by the
 * base's Farmhands. Fractions carry over (`Base.animalCarry`).
 */
export const tendAnimals = (options: { base: Base; from: number; to: number; people: Map<string, Character>; items: Item[] }): Tended => {
    const { people, items } = options;
    let base = options.base;
    const made = new Map<string, number>();
    const animals = base.animals ?? [];
    const days = Math.max(0, options.to - options.from);
    if (animals.length === 0 || days === 0) return { base, made, note: null };

    const homes = housed(base);
    const homed = ANIMAL_KINDS.reduce((sum, kind) => sum + homes[kind], 0);
    const loose = animals.length - homed;
    /* No home for any of them, and nothing to tend: said first, as it is the reason. */
    if (homed === 0) {
        const note = `${loose === 1 ? 'The animal has' : `All ${loose} have`} no home to be in: a pen with a gate, a coop or a barn would hold ${loose === 1 ? 'it' : 'them'}.`;
        return { base: { ...base, animalNote: note }, made, note };
    }
    const hands = staffOf(base, 'farmhand', people);
    if (hands.length === 0) {
        return { base: { ...base, animalNote: 'Nobody tends the animals: a Farmhand would.' }, made, note: 'Nobody tends the animals: a Farmhand would.' };
    }
    const strength = hands.reduce((sum, who) => sum + memberScore(who, 'farmhand') * moraleFactor(moraleAt(base, who.id)), 0) / hands.length;
    const reach = Math.min(1, (hands.length * TENDED_EACH) / Math.max(1, homed));
    const over = capacityOf(base, items, people).over ? OVER_CAPACITY_RATE : 1;
    const rng = createRng(`${base.seed}:animals:${Math.floor(options.from)}`);
    const carry: Record<string, number> = { ...(base.animalCarry ?? {}) };

    ANIMAL_KINDS.forEach(kind => {
        if (homes[kind] === 0) return;
        const def = ANIMALS[kind];
        const amount = (carry[kind] ?? 0) + homes[kind] * def.perDay * strength * reach * over * animalRate(base) * days;
        const whole = Math.floor(amount);
        carry[kind] = amount - whole;
        const total = def.makes.reduce((sum, [, weight]) => sum + weight, 0);
        for (let i = 0; i < whole; i++) {
            let pick = rng.next() * total;
            const name = (def.makes.find(([, weight]) => (pick -= weight) < 0) ?? def.makes[0])[0];
            const item = items.find(one => one.name === name);
            if (!item) continue;
            base = storeItems(base, item.id, 1);
            made.set(name, (made.get(name) ?? 0) + 1);
        }
    });
    const note = loose > 0
        ? `${loose} with no home to be in: a pen with a gate, a coop or a barn would hold ${loose === 1 ? 'it' : 'them'}.`
        : reach < 1 ? 'More animals than the Farmhands can tend: they give less.' : null;
    return { base: { ...base, animalCarry: carry, animalNote: note }, made, note };
};
