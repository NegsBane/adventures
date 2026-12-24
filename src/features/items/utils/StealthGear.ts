/**
 * What helps a party go unnoticed: a black hood, soft slippers, a cloak the colour of nothing.
 *
 * ## Worn, and added up across the party
 *
 * An item's stealth counts while it is **worn**, in whatever slot it fits — a hood on the belt,
 * slippers on the feet, a bandana on the head. A party's stealth is every member's worn stealth
 * added together, so more people dressed for it is better than one person dressed for it twice.
 *
 * That is a deliberately different question from `game-map/utils/Stealth.ts`, which asks how
 * close a creature on a map gets before it notices *one* character, and answers with the
 * party's noisiest member. Out on the road the question is whether the party is found at all,
 * and there what the party has done to be quiet adds up.
 *
 * ## What it does
 *
 * - **Fewer encounters on the road and in camp.** Five per cent fewer for each point, up to
 *   half — `stealthAvoidance`. Never all of them: a party that could not be found would have
 *   stepped out of the game rather than played it carefully.
 * - **Harder to notice on a map.** Each character's own worn stealth is concealment, under the
 *   same ceiling everything else there is.
 *
 * Matched on names, as tools are.
 */

import { Item, EquipmentSlotName } from '../types/Item';

/** As much of a character as these need: what they have on. Not `Character` — see `Item.ts` on why items do not reach into the character module. */
type Wearer = { equipment?: Partial<Record<string, string>> };

export interface StealthWear {
    words: RegExp;
    stealth: number;
    /**
     * Where it is worn, for things nothing else gives a slot to. A hood is a tool
     * (`Tools.ts`) and slippers are armour, so neither needs one here; a bandana is neither.
     */
    slot?: EquipmentSlotName;
}

export const STEALTH_WEAR: StealthWear[] = [
    { words: /nightrunner/i, stealth: 3 },
    { words: /black cloth|stealth wear/i, stealth: 2 },
    { words: /muffled boots/i, stealth: 1 },
    { words: /silk slippers/i, stealth: 2 },
    { words: /shadow cloak/i, stealth: 2 },
    { words: /scent masker/i, stealth: 1 },
    { words: /traveler's cloak/i, stealth: 1 },
    { words: /camouflage netting/i, stealth: 1 },
    { words: /bandana|mask \/ scarf/i, stealth: 1, slot: 'head' }
];

/** Each point of party stealth takes this share off the chance of an encounter. */
export const AVOIDANCE_PER_POINT = 0.05;

/** The most party stealth can take off. */
export const MAX_STEALTH_AVOIDANCE = 0.5;

export const stealthWearOf = (item: Item | null | undefined): StealthWear | undefined =>
    item && !item.magic ? STEALTH_WEAR.find(one => one.words.test(item.name)) : undefined;

/** The stealth a thing gives while worn. Zero for anything that gives none. */
export const itemStealth = (item: Item | null | undefined): number => stealthWearOf(item)?.stealth ?? 0;

/** The slot stealth wear goes in when nothing else says, if any. */
export const stealthSlotOf = (item: Item | null | undefined): EquipmentSlotName | undefined => stealthWearOf(item)?.slot;

/** Everything this character has on that helps them go unnoticed, counted once each. */
export const wornStealth = (character: Wearer, items: Item[]): number => {
    const byId = new Map(items.map(item => [item.id, item]));
    const ids = new Set(Object.values(character.equipment ?? {}).filter(Boolean) as string[]);
    return [...ids].reduce((total, id) => total + itemStealth(byId.get(id)), 0);
};

/** The party's stealth: everybody's worn stealth, added. */
export const partyStealth = (party: Wearer[], items: Item[]): number =>
    party.reduce((total, member) => total + wornStealth(member, items), 0);

/** How much of the chance of an encounter the party's stealth takes away, 0 to one half. */
export const stealthAvoidance = (stealth: number): number =>
    Math.min(MAX_STEALTH_AVOIDANCE, Math.max(0, stealth) * AVOIDANCE_PER_POINT);

export const describeStealthWear = (item: Item): string | null => {
    const stealth = itemStealth(item);
    return stealth > 0
        ? `Worn, +${stealth} to the party's stealth: fewer encounters on the road and in camp, and harder to notice.`
        : null;
};
