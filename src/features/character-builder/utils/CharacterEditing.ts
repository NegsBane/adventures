/**
 * Editing a character after they exist (§7.10).
 *
 * Two halves, deliberately different in how freely they let you change things:
 *
 * - **Identity** — name and portrait. Always editable, always free. Nothing depends on them.
 * - **Attributes** — every point the character has *earned* can be moved, at any time, for
 *   nothing.
 *
 * ## Why respec is free
 *
 * The vision's avoid-list names it outright:
 *
 * > *Negatives (features to avoid or at least make less painful): … skill respec costs*
 *
 * A respec fee does not create a decision; it creates a reason not to experiment, and then
 * a reason to look up the "correct" build before playing. Both are things the charter
 * separately forbids — the second is the wiki requirement. So changing your mind is free,
 * and the only thing a player loses by experimenting is the time it took.
 *
 * ## What cannot be edited, and why
 *
 * Race, class, profession and background are fixed. They are not stat allocations: they are
 * the character's history, and quests, Life Events and Dual Techs all key off them. A
 * mercenary "exiled from Oakhaven" who can become a different person on demand makes the
 * intertwined-backstories hook meaningless.
 *
 * Racial and background attribute bonuses are therefore the **floor** of a respec, never
 * part of the pool. A character can redistribute what they earned; they cannot redistribute
 * what they are.
 */

import {
    Character,
    CharacterAttributes,
    calculateHealth,
    calculateCarryingCapacity
} from '../types/Character';
import { EXPERIENCE_SYSTEM } from './ExperienceSystem';

export const ATTRIBUTE_KEYS: Array<keyof CharacterAttributes> = [
    'strength', 'dexterity', 'constitution', 'intuition', 'knowledge', 'charisma'
];

/** Every character starts each attribute here, before race and background. */
const BASE_ATTRIBUTE = 1;

/**
 * The lowest each attribute may be set to.
 *
 * Reconstructed from the character's own race and background rather than stored, so it
 * stays correct for characters created before this existed — the same regenerate-rather-
 * than-persist reasoning the world layer uses (ADR-010).
 */
export const attributeFloor = (character: Character): CharacterAttributes => {
    const floor = {} as CharacterAttributes;

    ATTRIBUTE_KEYS.forEach(key => {
        const racial = character.race?.attributeModifiers?.[key] ?? 0;
        const background = character.background?.skillBonuses?.[key] ?? 0;
        floor[key] = BASE_ATTRIBUTE + racial + background;
    });

    return floor;
};

/**
 * Points the character has earned and spent, and can therefore move.
 *
 * Clamped at zero per attribute: a character edited by an older build, or hand-imported,
 * could sit below its own floor, and that should read as "nothing to reclaim here" rather
 * than as negative points that would corrupt the pool.
 */
export const spentPoints = (character: Character): number => {
    const floor = attributeFloor(character);
    return ATTRIBUTE_KEYS.reduce(
        (total, key) => total + Math.max(0, character.attributes[key] - floor[key]),
        0
    );
};

/** Everything available to distribute: already spent, plus any banked from levelling. */
export const respecPool = (character: Character): number =>
    spentPoints(character) + Math.max(0, character.availableAttributePoints ?? 0);

export interface RespecResult {
    success: boolean;
    message: string;
    /** The edited character. Only present on success. */
    character?: Character;
}

/**
 * Apply a full attribute allocation.
 *
 * Takes *absolute* values rather than deltas. A respec sets where every point ends up, and
 * expressing that as a list of increments would make "move two points from strength to
 * knowledge" a pair of operations that could half-apply.
 *
 * Never mutates the character it is given — the caller decides whether to save.
 */
export const applyRespec = (
    character: Character,
    allocation: CharacterAttributes
): RespecResult => {
    const floor = attributeFloor(character);
    const pool = respecPool(character);

    for (const key of ATTRIBUTE_KEYS) {
        const value = allocation[key];

        if (!Number.isInteger(value)) {
            return { success: false, message: `${key} must be a whole number` };
        }
        if (value < floor[key]) {
            return {
                success: false,
                message: `${key} cannot go below ${floor[key]} — that much is who they are, not what they earned`
            };
        }
        if (value > EXPERIENCE_SYSTEM.MAX_ATTRIBUTE) {
            return {
                success: false,
                message: `${key} cannot exceed ${EXPERIENCE_SYSTEM.MAX_ATTRIBUTE}`
            };
        }
    }

    const assigned = ATTRIBUTE_KEYS.reduce(
        (total, key) => total + (allocation[key] - floor[key]),
        0
    );

    if (assigned > pool) {
        return {
            success: false,
            message: `That spends ${assigned} points and only ${pool} are available`
        };
    }

    /*
     * Health moves with constitution, so the ratio is preserved rather than the absolute.
     * A character at half health who respecs into more constitution should still be at
     * half — coming out of an edit fully healed would make the editor a healing item, and
     * coming out at the old absolute would be a silent nerf.
     */
    const edited: Character = {
        ...character,
        attributes: { ...allocation },
        // Whatever was not assigned stays banked rather than evaporating.
        availableAttributePoints: pool - assigned,
        updatedAt: new Date()
    };

    const healthRatio = character.maxHealth > 0
        ? character.currentHealth / character.maxHealth
        : 1;

    edited.maxHealth = calculateHealth(edited);
    edited.currentHealth = Math.max(
        character.currentHealth > 0 ? 1 : 0,
        Math.floor(edited.maxHealth * healthRatio)
    );

    edited.inventory = {
        ...edited.inventory,
        capacity: calculateCarryingCapacity(edited)
    };

    return { success: true, message: 'Changes saved.', character: edited };
};

/** Rename and re-portrait. Separate because neither can fail in an interesting way. */
export const applyIdentity = (
    character: Character,
    changes: { name?: string; avatarId?: string }
): Character => {
    const name = changes.name?.trim();

    return {
        ...character,
        // An empty name would leave a character that cannot be told apart in any list.
        name: name && name.length > 0 ? name : character.name,
        avatar: changes.avatarId
            ? { ...character.avatar, id: changes.avatarId }
            : character.avatar,
        updatedAt: new Date()
    };
};
