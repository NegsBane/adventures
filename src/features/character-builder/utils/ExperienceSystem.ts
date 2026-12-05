/**
 * Character Experience and Leveling System
 * Handles experience gain, level progression, and attribute point allocation
 */

import { Character, calculateHealth } from '../types/Character';
import { offerFor, hasOffer, learnOffered, raiseOffered, raisableFor, declineOffer } from '../../magic/utils/Advancement';

// Experience system constants
export const EXPERIENCE_SYSTEM = {
    MAX_LEVEL: 25,
    MAX_ATTRIBUTE: 25,
    BASE_EXPERIENCE_PER_LEVEL: 1000, // Level 1 → 2 requires 1000 XP
} as const;

// Experience requirements for each level (cumulative)
export interface LevelRequirement {
    level: number;
    totalExperienceRequired: number;
    experienceForThisLevel: number;
}

// Character leveling result
export interface LevelUpResult {
    levelsGained: number;
    oldLevel: number;
    newLevel: number;
    attributePointsGained: number;
    availableAttributePoints: number;
    isMaxLevel: boolean;
}

// Attribute point allocation
export interface AttributePointAllocation {
    strength: number;
    dexterity: number;
    constitution: number;
    intuition: number;
    knowledge: number;
    charisma: number;
}

/**
 * Calculate the total experience required to reach a specific level
 * Level 1 → 2: 1000 XP
 * Level 2 → 3: 2000 XP (total: 3000 XP)
 * Level 3 → 4: 3000 XP (total: 6000 XP)
 * And so on...
 */
export const calculateTotalExperienceRequired = (targetLevel: number): number => {
    if (targetLevel <= 1) return 0;

    let totalExperience = 0;
    for (let level = 1; level < targetLevel; level++) {
        totalExperience += level * EXPERIENCE_SYSTEM.BASE_EXPERIENCE_PER_LEVEL;
    }

    return totalExperience;
};

/**
 * Calculate experience required for the next level only
 */
export const calculateExperienceForNextLevel = (currentLevel: number): number => {
    if (currentLevel >= EXPERIENCE_SYSTEM.MAX_LEVEL) return 0;
    return currentLevel * EXPERIENCE_SYSTEM.BASE_EXPERIENCE_PER_LEVEL;
};

/**
 * Generate level requirements table for all levels
 */
export const generateLevelRequirementsTable = (): LevelRequirement[] => {
    const requirements: LevelRequirement[] = [];

    for (let level = 1; level <= EXPERIENCE_SYSTEM.MAX_LEVEL; level++) {
        const totalRequired = calculateTotalExperienceRequired(level);
        const experienceForLevel = level === 1 ? 0 : (level - 1) * EXPERIENCE_SYSTEM.BASE_EXPERIENCE_PER_LEVEL;

        requirements.push({
            level,
            totalExperienceRequired: totalRequired,
            experienceForThisLevel: experienceForLevel
        });
    }

    return requirements;
};

/**
 * Determine what level a character should be based on their experience
 */
export const calculateLevelFromExperience = (experience: number): number => {
    if (experience <= 0) return 1;

    for (let level = EXPERIENCE_SYSTEM.MAX_LEVEL; level >= 1; level--) {
        const requiredExp = calculateTotalExperienceRequired(level);
        if (experience >= requiredExp) {
            return level;
        }
    }

    return 1;
};

/**
 * Calculate experience needed to reach the next level
 */
export const calculateExperienceToNextLevel = (character: Character): number => {
    const currentLevel = character.level;
    const currentExperience = character.experience;

    if (currentLevel >= EXPERIENCE_SYSTEM.MAX_LEVEL) return 0;

    const nextLevelRequirement = calculateTotalExperienceRequired(currentLevel + 1);
    return Math.max(0, nextLevelRequirement - currentExperience);
};

/**
 * Award experience to a character and handle level ups
 */
export const awardExperience = (
    character: Character,
    experienceGained: number
): LevelUpResult => {
    const oldLevel = character.level;

    // Add experience
    character.experience += experienceGained;

    // Calculate new level
    const newLevel = Math.min(
        calculateLevelFromExperience(character.experience),
        EXPERIENCE_SYSTEM.MAX_LEVEL
    );

    // Update character level
    character.level = newLevel;

    // Calculate levels gained and attribute points
    const levelsGained = newLevel - oldLevel;
    const attributePointsGained = levelsGained; // 1 attribute point per level

    // Update next level experience requirement
    character.nextLevelExperience = calculateTotalExperienceRequired(newLevel + 1);

    // Add to available attribute points (if character has this property)
    if (!character.availableAttributePoints) {
        character.availableAttributePoints = 0;
    }
    character.availableAttributePoints += attributePointsGained;

    /*
     * And the character gets tougher, which they did not.
     *
     * `calculateHealth` has always included `(level - 1) * (hitDie / 2)`, so levelling was
     * *supposed* to raise the maximum — but only attribute allocation ever recomputed it,
     * and that only when constitution moved. So a character could reach level five with a
     * level-one body, and the reward for a hard fight was a bigger number on the sheet and
     * nothing else. Reported as "hitpoints did not appear to increase after level up".
     *
     * The new health is **added** rather than scaled: levelling is a reward and should not
     * be worth less for being taken while wounded. Attribute allocation scales instead,
     * because that is a redistribution rather than a gain — and scaling there cannot heal
     * anybody, while scaling here would heal a character in proportion to how hurt they
     * were, which is a strange thing for a level-up to do.
     */
    if (levelsGained > 0) {
        const before = character.maxHealth;
        character.maxHealth = calculateHealth(character);
        character.currentHealth += Math.max(0, character.maxHealth - before);

        /*
         * And a caster is offered something new to cast.
         *
         * Here rather than in either level-up screen, because there are two of them now
         * — the Character Builder and the member sheet on the map — and a grant that
         * lived in one would be a grant the other did not make. This is the single
         * function both doors go through.
         *
         * An **offer**, not a grant: three to choose from, the same three every time,
         * waiting until somebody picks. A spell that arrives unbidden is a number going
         * up; one chosen from three is a decision, which is what the charter asks a
         * level to be. `offerFor` returns nothing for a character who casts nothing, so
         * a fighter levels exactly as they always did.
         */
        const offer = offerFor(character, character.level);
        if (offer) character.spellOffer = offer;
    }

    return {
        levelsGained,
        oldLevel,
        newLevel,
        attributePointsGained,
        availableAttributePoints: character.availableAttributePoints,
        isMaxLevel: newLevel >= EXPERIENCE_SYSTEM.MAX_LEVEL
    };
};

/**
 * Calculate experience reward for defeating a monster
 * Based on monster level vs character level
 */
export const calculateMonsterExperienceReward = (
    characterLevel: number,
    monsterLevel: number,
    baseReward: number = 100
): number => {
    // Difficulty scaling factor
    const levelDifference = monsterLevel - characterLevel;

    if (levelDifference >= 5) {
        // Very hard monsters give 150% experience
        return Math.floor(baseReward * 1.5);
    } else if (levelDifference >= 3) {
        // Hard monsters give 125% experience
        return Math.floor(baseReward * 1.25);
    } else if (levelDifference >= 1) {
        // Slightly harder monsters give 100% experience
        return baseReward;
    } else if (levelDifference >= -2) {
        // Equal or slightly easier monsters give 75% experience
        return Math.floor(baseReward * 0.75);
    } else if (levelDifference >= -5) {
        // Much easier monsters give 50% experience
        return Math.floor(baseReward * 0.5);
    } else {
        // Trivial monsters give 25% experience
        return Math.floor(baseReward * 0.25);
    }
};

/**
 * Apply attribute points to a character
 */
export const applyAttributePoints = (
    character: Character,
    allocation: AttributePointAllocation
): { success: boolean; message: string } => {
    // Reject negative or fractional allocations. Without this, a negative value passes the
    // "enough points" check below and then *increases* availableAttributePoints when it is
    // subtracted, letting a caller mint points by spending -5 strength.
    const invalidEntry = Object.entries(allocation).find(
        ([, points]) => !Number.isInteger(points) || points < 0
    );
    if (invalidEntry) {
        return {
            success: false,
            message: `Invalid allocation for ${invalidEntry[0]}: must be a non-negative whole number`
        };
    }

    // Calculate total points to allocate
    const totalPointsToAllocate = Object.values(allocation).reduce((sum, points) => sum + points, 0);

    // Check if character has enough available points
    if (totalPointsToAllocate > (character.availableAttributePoints || 0)) {
        return {
            success: false,
            message: `Not enough attribute points. Available: ${character.availableAttributePoints || 0}, Requested: ${totalPointsToAllocate}`
        };
    }

    // Check attribute limits
    const newAttributes = { ...character.attributes };
    let invalidAttribute = '';

    for (const [attr, points] of Object.entries(allocation)) {
        const attributeKey = attr as keyof typeof character.attributes;
        const newValue = character.attributes[attributeKey] + points;

        if (newValue > EXPERIENCE_SYSTEM.MAX_ATTRIBUTE) {
            invalidAttribute = attr;
            break;
        }

        newAttributes[attributeKey] = newValue;
    }

    if (invalidAttribute) {
        return {
            success: false,
            message: `${invalidAttribute} would exceed maximum of ${EXPERIENCE_SYSTEM.MAX_ATTRIBUTE}`
        };
    }

    // Apply the changes
    character.attributes = newAttributes;
    character.availableAttributePoints = (character.availableAttributePoints || 0) - totalPointsToAllocate;
    character.updatedAt = new Date();

    // Recalculate health if constitution changed. Defer to calculateHealth rather than
    // repeating the formula here — this used to be a second copy that could drift.
    if (allocation.constitution > 0) {
        // Capture the damage ratio before maxHealth moves. Guard the divide: a character
        // with maxHealth 0 would otherwise produce NaN current health.
        const healthRatio = character.maxHealth > 0
            ? character.currentHealth / character.maxHealth
            : 1;

        character.maxHealth = calculateHealth(character);
        character.currentHealth = Math.floor(character.maxHealth * healthRatio);
    }

    return {
        success: true,
        message: `Successfully allocated ${totalPointsToAllocate} attribute points`
    };
};

/**
 * Get character level progression info
 */
export const getCharacterProgressionInfo = (character: Character) => {
    const currentLevel = character.level;
    const currentExperience = character.experience;
    const experienceToNext = calculateExperienceToNextLevel(character);
    const currentLevelExp = currentLevel > 1 ? calculateTotalExperienceRequired(currentLevel) : 0;
    const nextLevelExp = calculateTotalExperienceRequired(currentLevel + 1);
    const progressInCurrentLevel = currentExperience - currentLevelExp;
    const experienceNeededForCurrentLevel = nextLevelExp - currentLevelExp;

    return {
        currentLevel,
        currentExperience,
        experienceToNext,
        progressInCurrentLevel,
        experienceNeededForCurrentLevel,
        progressPercentage: experienceNeededForCurrentLevel > 0
            ? Math.floor((progressInCurrentLevel / experienceNeededForCurrentLevel) * 100)
            : 100,
        isMaxLevel: currentLevel >= EXPERIENCE_SYSTEM.MAX_LEVEL,
        availableAttributePoints: character.availableAttributePoints || 0
    };
};

/**
 * Whether a character has something from levelling still to take: attribute points to spend,
 * a level earned and not yet taken, or a spell to choose. What the dot on their portrait and
 * the level-up bar on their sheet both ask, so the two cannot disagree.
 */
export const levelUpWaiting = (character: Character): boolean =>
    calculateLevelFromExperience(character.experience ?? 0) > character.level
    || (character.availableAttributePoints ?? 0) > 0
    || hasOffer(character);

/**
 * Bring a character up to a level the way levelling does, choosing for them.
 *
 * For somebody who joins at a level they did not play through: a mercenary hired at a guild,
 * a companion met on the road. Both used to be made at level 1 and then simply **labelled** with
 * the level — so a level-5 gnome sorcerer joined with a level-1 body, level-1 attributes and the
 * spells a sorcerer starts with. Reported exactly so.
 *
 * Each level goes through `awardExperience`, the same door a player's levels go through, so the
 * health, the attribute point and the spell offer are the ones anybody else would get. Then the
 * choices a player would make are made: the point goes into the class's primary attribute, and a
 * spell offer is taken — the first new spell offered, or failing that the first spell that can be
 * raised. Mutates `character`.
 */
export const advanceToLevel = (character: Character, target: number): void => {
    const goal = Math.min(Math.max(1, Math.floor(target)), EXPERIENCE_SYSTEM.MAX_LEVEL);

    while (character.level < goal) {
        const needed = calculateTotalExperienceRequired(character.level + 1) - (character.experience ?? 0);
        const result = awardExperience(character, Math.max(1, needed));
        if (result.levelsGained <= 0) break;

        const points = character.availableAttributePoints ?? 0;
        const primary = character.characterClass?.primaryAttribute ?? 'strength';
        if (points > 0 && character.attributes[primary] + points <= EXPERIENCE_SYSTEM.MAX_ATTRIBUTE) {
            applyAttributePoints(character, {
                strength: 0, dexterity: 0, constitution: 0, intuition: 0, knowledge: 0, charisma: 0,
                [primary]: points
            });
        }

        const offer = character.spellOffer;
        if (offer) {
            if (offer.spellIds.length > 0) learnOffered(character, offer.spellIds[0]);
            else if (raisableFor(character).length > 0) raiseOffered(character, raisableFor(character)[0].id);
            else declineOffer(character);
        }
    }

    character.currentHealth = character.maxHealth;
};

/**
 * A character who carries a level without the experience for it, levelled properly — or null.
 *
 * Hires and road companions were made at level 1 and labelled with their level, with no
 * experience behind it. Their bodies, attributes and spells were level 1, and because the level
 * is worked out from experience whenever some is awarded, the first fight would have dropped
 * them to level 1. Replayed from level 1 through `advanceToLevel`; anybody whose experience
 * already covers their level (every character the player levelled) is left alone.
 */
export const relevelled = (character: Character): Character | null => {
    if (character.level <= 1) return null;
    if ((character.experience ?? 0) >= calculateTotalExperienceRequired(character.level)) return null;

    const fixed: Character = { ...character, level: 1, experience: 0 };
    advanceToLevel(fixed, character.level);
    return fixed;
};
