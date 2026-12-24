/**
 * Binding essences into gear, and the masterwork roll.
 *
 * The vision:
 *
 * > *"Masterwork RNG: When crafting, the character's skill level should determine a
 * > 'critical success' chance that adds a unique name and extra stat to the item, making
 * > player-made gear feel legendary."*
 *
 * ## Reconciling "RNG" with "no slot machines"
 *
 * The charter is blunt that acquisition must be deterministic — no re-rolling for a better
 * outcome. The vision asks for a critical-success *chance*. These only look contradictory.
 *
 * The roll here is seeded from the **inputs**: who is crafting, what they are crafting from,
 * which essences go in, and the day. Given the same attempt it always produces the same
 * result, so reloading a save and trying again yields exactly what it yielded before. There
 * is nothing to fish for.
 *
 * What the player *can* change is the odds — by raising the Crafting skill, or by bringing
 * different materials. That is the difference between a chance you can influence and a
 * lever you can pull repeatedly, and it is the whole reason this is not a slot machine.
 *
 * ## Charter constraints
 *
 * - **Never lose what you crafted.** A failed masterwork roll still produces the item with
 *   every essence bound into it. There is no "crafting failure" that consumes materials and
 *   returns nothing — that is the durability-loop misery the vision's avoid-list names.
 * - **Gold is not a gate.** Crafting costs essences and skill, never coin.
 */

import { Item } from '../../items/types/Item';
import { Character } from '../../character-builder/types/Character';
import { createRng, deriveSeed } from '../../../shared/utils/Rng';
import {
    ESSENCES,
    EssencePouch,
    essenceCount,
    EssenceKind
} from '../types/Essence';

/** Crafting skill at which a masterwork becomes a real possibility. */
export const MASTERWORK_FLOOR = 20;

/** The best odds any crafter can reach. A certainty would make the roll meaningless. */
export const MASTERWORK_CEILING = 0.45;

/** What a masterwork adds on top of the essences, as a share of their total. */
export const MASTERWORK_BONUS = 1;

const MASTERWORK_TITLES = [
    'of the Long Watch',
    'of Ashford Forge',
    'the Unlooked-For',
    'of the Ninth Day',
    'the Quiet Argument',
    'of Cold Mornings'
];

/**
 * Chance of a masterwork, from the crafter's skill.
 *
 * Below the floor it is zero — a novice does not make legendary gear by accident, and a
 * chance that is never zero would make skill feel decorative. Above it the odds climb
 * steadily and cap short of certain.
 */
export const masterworkChance = (craftingSkill: number): number => {
    if (craftingSkill < MASTERWORK_FLOOR) return 0;
    return Math.min(MASTERWORK_CEILING, (craftingSkill - MASTERWORK_FLOOR) / 100);
};

export interface ForgeRequest {
    /** The item being improved. Its name, category and base stats carry over. */
    base: Item;
    /** Essences to bind, as a pouch-shaped cost. */
    essences: EssencePouch;
    crafter: Character;
    /** Day of the run, so the same attempt on a later day is a genuinely new attempt. */
    day: number;
}

export interface ForgeResult {
    item: Item;
    masterwork: boolean;
    /** What was consumed, for the caller to deduct. */
    spent: EssencePouch;
    /** Plain-language summary for the log. */
    description: string;
}

/** Total magnitude of one kind of essence in a pouch. */
const magnitudeOf = (essences: EssencePouch, kind: EssenceKind): number =>
    Object.entries(essences).reduce((total, [id, count]) => {
        const definition = ESSENCES[id];
        if (!definition || definition.kind !== kind) return total;
        return total + definition.magnitude * Math.max(0, count);
    }, 0);

const craftingSkillOf = (character: Character): number =>
    character.skills?.crafting?.level ?? 0;

/**
 * Bind essences into an item.
 *
 * Returns null when nothing was offered — an empty recipe should not consume a turn or
 * produce a duplicate item with no change to it.
 */
export const forge = (request: ForgeRequest): ForgeResult | null => {
    const { base, essences, crafter, day } = request;

    const offered = Object.values(essences).reduce((total, count) => total + Math.max(0, count), 0);
    if (offered <= 0) return null;

    /*
     * Seeded from the attempt itself: crafter, base item, exactly which essences, and the
     * day. Reloading and repeating the same attempt reproduces the same result, so there is
     * nothing to re-roll for — but changing the recipe, or coming back with more skill, is a
     * different attempt with different odds.
     */
    const recipe = Object.entries(essences)
        .filter(([, count]) => count > 0)
        .map(([id, count]) => `${id}x${count}`)
        .sort()
        .join('|');

    const rng = createRng(deriveSeed(
        crafter.id.length + day,
        `forge:${crafter.id}:${base.id}:${recipe}:${day}`
    ));

    const skill = craftingSkillOf(crafter);
    const masterwork = rng.next() < masterworkChance(skill);

    const damage = magnitudeOf(essences, 'damage');
    const armour = magnitudeOf(essences, 'armour');
    const lightness = magnitudeOf(essences, 'weight');

    /*
     * And whichever element was put in, if one was.
     *
     * The **first** named rather than all of them, and by design: a sword is fire or it
     * is frost. Two elements in one blade would need a damage model that splits a roll
     * between them, and the honest version of that is two swords.
     */
    const elemental = Object.entries(essences)
        .filter(([, count]) => count > 0)
        .map(([id]) => ESSENCES[id])
        .find(essence => essence?.kind === 'element');

    const element = elemental?.element;

    // A masterwork adds one more of whatever the piece is already about, rather than a new
    // kind of bonus — so it reads as "this one came out especially well", not as a different
    // item that happens to share a name.
    const extra = masterwork ? MASTERWORK_BONUS : 0;
    const title = masterwork ? rng.pick(MASTERWORK_TITLES) : null;

    const item: Item = {
        ...base,
        // A new id: the crafted piece is its own thing, and must not overwrite the
        // catalogue entry it was made from.
        id: `crafted_${base.id}_${rng.seed}`,
        name: title ? `${base.name} ${title}` : `${base.name} (bound)`,
        // Never below a tenth of a pound — a weightless item would break encumbrance maths.
        weight: Math.max(0.1, base.weight - lightness * 0.5),
        ...(damage + extra > 0 && base.category === 'Weapon'
            ? { damageBonus: (base.damageBonus ?? 0) + damage + extra }
            : {}),
        ...(armour + extra > 0 && base.category !== 'Weapon'
            ? { armorValue: (base.armorValue ?? 0) + armour + extra }
            : {}),

        /*
         * An element cuts both ways, depending on what it goes into.
         *
         * Into a **weapon**, it becomes what the weapon deals — every swing then runs
         * through `elementMultiplier`, so the blade is better against some things and
         * worse against others. That is a real trade rather than a flat upgrade, which
         * is what makes choosing one interesting.
         *
         * Into anything else, it becomes resistance — `use: 'passive'` and a resistance
         * list is exactly the shape `gearResists` already reads, so a pair of bound
         * boots halves fire with no new machinery at all.
         */
        ...(element && base.category === 'Weapon' ? { element } : {}),
        ...(element && base.category !== 'Weapon'
            ? {
                magic: {
                    ...(base.magic ?? {}),
                    use: 'passive' as const,
                    resistances: [
                        ...(base.magic?.resistances ?? []).filter(one => one !== element),
                        element
                    ]
                }
            }
            : {})
    };

    const gains: string[] = [];
    if (damage + extra > 0 && base.category === 'Weapon') gains.push(`+${damage + extra} damage`);
    if (armour + extra > 0 && base.category !== 'Weapon') gains.push(`+${armour + extra} armour`);
    if (lightness > 0) gains.push(`${(lightness * 0.5).toFixed(1)} lb lighter`);
    if (element) {
        gains.push(base.category === 'Weapon'
            ? `deals ${element} damage`
            : `resists ${element}`);
    }

    return {
        item,
        masterwork,
        spent: essences,
        description: masterwork
            ? `${item.name} — a masterwork. ${gains.join(', ')}.`
            : `${item.name}. ${gains.join(', ')}.`
    };
};

/** Whether the pouch can cover a recipe. Shown before the player commits. */
export const canAfford = (pouch: EssencePouch, recipe: EssencePouch): boolean =>
    Object.entries(recipe).every(([id, count]) => essenceCount(pouch, id) >= count);
