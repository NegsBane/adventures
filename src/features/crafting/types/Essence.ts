/**
 * Essences — what a melted-down magic item leaves behind.
 *
 * The vision:
 *
 * > *"Soul-Binding/Refining: Let players 'melt down' random magic items to extract a
 * > specific property (e.g. +5 Fire Damage) and apply it to a crafted sword. This makes even
 * > 'junk' loot valuable."*
 *
 * That last clause is the design goal, not a nice side effect. A loot system that drops
 * things you immediately sell has a hole in it; salvage is what turns the fourth identical
 * hand-axe into progress on the sword you actually want.
 *
 * ## Charter constraints
 *
 * - **Deterministic acquisition.** What an item yields is a function of the item, not a
 *   roll. Salvaging the same thing twice gives the same essence, so nobody reloads for a
 *   better outcome — there is no better outcome to fish for.
 * - **No spec-check walls.** Every essence improves something a character already does.
 *   None of them is a key that some content demands.
 * - **Never lose what you crafted.** Salvage consumes *loot*; it is offered on things the
 *   party picked up, and the panel says plainly what it will destroy.
 */

import { Item, ItemCategory, convertToCopper } from '../../items/types/Item';
import { spellById } from '../../magic/data/Spellbook';

/** What an essence improves when bound into an item. */
export type EssenceKind = 'damage' | 'armour' | 'weight' | 'element';

export interface EssenceDefinition {
    id: string;
    name: string;
    kind: EssenceKind;
    /** How much one unit of it is worth when bound. */
    magnitude: number;
    description: string;
    /**
     * Which element, for the `element` kind.
     *
     * An elemental essence does something different depending on what it goes into: a
     * **weapon** starts dealing that element, so resistance and vulnerability begin to
     * matter to every swing; **anything else** resists it. That is the same duality the
     * element already has everywhere else in the game, and it is what makes these worth
     * hoarding rather than spending on the first thing to hand — the party that met a
     * fire drake wants cinders in their armour, and the party about to meet a troll
     * wants them in a sword.
     */
    element?: string;
}

export const ESSENCES: Record<string, EssenceDefinition> = {
    ember: {
        id: 'ember',
        name: 'Ember',
        kind: 'damage',
        magnitude: 1,
        description: 'Holds a little heat. Bites harder than it looks.'
    },
    fury: {
        id: 'fury',
        name: 'Fury',
        kind: 'damage',
        magnitude: 2,
        description: 'Something angry was in this once.'
    },
    ward: {
        id: 'ward',
        name: 'Ward',
        kind: 'armour',
        magnitude: 1,
        description: 'Turns a blow aside a fraction more often than luck would.'
    },
    bulwark: {
        id: 'bulwark',
        name: 'Bulwark',
        kind: 'armour',
        magnitude: 2,
        description: 'Heavy old magic, and stubborn with it.'
    },
    lightness: {
        id: 'lightness',
        name: 'Lightness',
        kind: 'weight',
        magnitude: 1,
        description: 'Carries as though it wanted to be carried.'
    },

    /*
     * What a magical thing leaves when you melt it down.
     *
     * The three above come from ordinary loot — a weapon gives ember, armour gives ward.
     * These come only from **magical** loot, and they are the reason a wand you cannot
     * use is still worth carrying home. Deterministic like everything else here: a fire
     * wand gives cinders, always, so there is nothing to reload for.
     */
    cinder: {
        id: 'cinder',
        name: 'Cinder',
        kind: 'element',
        magnitude: 1,
        element: 'fire',
        description: 'Still warm. It has not finished being a fire.'
    },
    rime: {
        id: 'rime',
        name: 'Rime',
        kind: 'element',
        magnitude: 1,
        element: 'frost',
        description: 'Cold in a way that has nothing to do with the weather.'
    },
    spark: {
        id: 'spark',
        name: 'Spark',
        kind: 'element',
        magnitude: 1,
        element: 'lightning',
        description: 'Jumps to whatever is nearest. Mind your hands.'
    },
    bile: {
        id: 'bile',
        name: 'Bile',
        kind: 'element',
        magnitude: 1,
        element: 'poison',
        description: 'Eats slowly through whatever it is kept in.'
    },
    gloom: {
        id: 'gloom',
        name: 'Gloom',
        kind: 'element',
        magnitude: 1,
        element: 'shadow',
        description: 'A handful of somewhere the light did not reach.'
    },
    halo: {
        id: 'halo',
        name: 'Halo',
        kind: 'element',
        magnitude: 1,
        element: 'radiant',
        description: 'Warm, and faintly disapproving.'
    }
};

/** The elemental essences, in catalogue order. */
export const ELEMENTAL_ESSENCES = Object.values(ESSENCES)
    .filter(essence => essence.kind === 'element');

export const ESSENCE_IDS = Object.keys(ESSENCES);

/** How many of each essence the party is holding. */
export type EssencePouch = Record<string, number>;

export const essenceCount = (pouch: EssencePouch, id: string): number =>
    Math.max(0, Math.floor(pouch[id] ?? 0));

export const addEssence = (pouch: EssencePouch, id: string, amount = 1): EssencePouch => ({
    ...pouch,
    [id]: essenceCount(pouch, id) + Math.max(0, amount)
});

/**
 * Remove essences, refusing rather than going negative.
 *
 * Returns null when the pouch cannot cover the cost, so a caller cannot half-apply a recipe
 * and leave the player short.
 */
export const spendEssences = (
    pouch: EssencePouch,
    cost: EssencePouch
): EssencePouch | null => {
    const next = { ...pouch };

    for (const [id, amount] of Object.entries(cost)) {
        const held = essenceCount(next, id);
        if (held < amount) return null;
        next[id] = held - amount;
    }

    return next;
};

export const totalEssences = (pouch: EssencePouch): number =>
    ESSENCE_IDS.reduce((total, id) => total + essenceCount(pouch, id), 0);

/**
 * What an item yields when melted down.
 *
 * A pure function of the item, so the answer is the same every time and can be shown before
 * the player commits. Value decides how much: a fine sword is worth more than a sack of
 * grain, which is what makes salvage a real alternative to selling.
 *
 * Weapons give offensive essences, armour defensive ones, everything else gives lightness —
 * so the category you had decides the category you get, and hoarding one kind of junk does
 * not quietly become a path to every kind of upgrade.
 */
/**
 * The element a magical item is made of, if it is made of one.
 *
 * Read from the **spell it casts** rather than from its name, so a wand renamed by a
 * player still melts down into what it actually did. A passive ring reports whatever it
 * resists, which is the same fact seen from the other side.
 */
const elementOf = (item: Item): string | null => {
    const resisted = item.magic?.resistances?.[0];
    if (resisted) return resisted;

    const spell = item.magic?.spellId ? spellById(item.magic.spellId) : undefined;
    const damage = spell?.payloads.find(payload => payload.kind === 'damage');
    if (damage && damage.kind === 'damage') return damage.element;

    const ground = spell?.payloads.find(payload => payload.kind === 'ground');
    if (ground && ground.kind === 'ground') return ground.element;

    return null;
};

/** Which essence carries an element, if any does. */
const essenceForElement = (element: string): string | null =>
    ELEMENTAL_ESSENCES.find(essence => essence.element === element)?.id ?? null;

/**
 * What the party knows, where knowing changes what they can get out of a thing.
 *
 * One flag today and shaped as a record anyway, because the alternative is a boolean
 * positional argument that every future caller has to guess the meaning of.
 */
export interface SalvageKnowledge {
    /**
     * The Lore Archive's second chapter, in effect.
     *
     * *"The old work bound something into everything it made. Knowing that, you can take it
     * back out again instead of melting it for scrap."* Before the party reads that, a
     * magical thing melted down gives what was bound into it and the rest goes on the
     * floor. After, they get the metal as well — the same item, worked properly.
     */
    knowsTheOldWork?: boolean;
}

export const salvageYield = (item: Item, knowledge: SalvageKnowledge = {}): EssencePouch => {
    const worth = convertToCopper(item.price ?? { gold: 0, silver: 0, copper: 0 });

    // One essence for anything at all, a second for something genuinely valuable.
    const count = worth >= 200 ? 2 : 1;

    const armourLike: ItemCategory[] = ['Armor'];
    const weaponLike: ItemCategory[] = ['Weapon'];

    /** What the thing is physically made of, before anything was bound into it. */
    const material = weaponLike.includes(item.category)
        ? (worth >= 200 ? 'fury' : 'ember')
        : armourLike.includes(item.category)
            ? (worth >= 200 ? 'bulwark' : 'ward')
            : 'lightness';

    /*
     * A magical thing gives back what it was made of.
     *
     * This is the answer to the fourth wand of fire bolt, which the party cannot use and
     * will not sell for much: it is cinders, and cinders make a burning sword. The
     * vision’s *"even junk loot is valuable"* line only half worked while every salvage
     * in the game gave one of three grey essences.
     */
    const element = elementOf(item);
    const elemental = element ? essenceForElement(element) : null;

    if (elemental) {
        /*
         * And once the party knows what the old work did, they get both halves.
         *
         * Deliberately *additive rather than better*: the element was always recoverable
         * and still is, so nothing the player already did becomes the wrong choice in
         * hindsight. What changes is that the rest of the wand stops being thrown away —
         * which is the honest reading of the chapter, and keeps the payout soft. A party
         * that never finds the Archive loses materials, never access.
         */
        return knowledge.knowsTheOldWork
            ? { [elemental]: count, [material]: count }
            : { [elemental]: count };
    }

    return { [material]: count };
};

/** One-line summary of what melting something down will give. */
export const describeSalvage = (item: Item, knowledge: SalvageKnowledge = {}): string =>
    Object.entries(salvageYield(item, knowledge))
        .map(([id, count]) => `${count} × ${ESSENCES[id]?.name ?? id}`)
        .join(', ');
