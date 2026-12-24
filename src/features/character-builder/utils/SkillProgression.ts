/**
 * Skill Progression System
 * Handles skill level ups, experience tracking, and character skill management
 */

import { Character } from '../types/Character';
import {
    SKILLS,
    CharacterSkills,
    SKILL_PROGRESSION,
    calculateLevelUpChance,
    getSkillBonus
} from '../types/Skills';

// Result of a skill usage that might trigger level up
export interface SkillUsageResult {
    skillId: string;
    skillName: string;
    oldLevel: number;
    newLevel: number;
    leveledUp: boolean;
    chanceToLevelUp: number;
    actualRoll: number;
    isMaxLevel: boolean;
}

// Result of applying skill level ups to a character
export interface SkillProgressionResult {
    character: Character;
    skillsUsed: SkillUsageResult[];
    totalLevelUps: number;
}

/**
 * How much of the usual chance to improve a try that failed still carries.
 *
 * Failing taught exactly as much as succeeding, and a failure costs nothing to repeat: a lock
 * that would not open was a training ground. The 2026-10-10 playtest took Sleight of Hand from
 * 0 to 4 in five failed tries at one lock, and Medicine from 5 to 10 in about fifteen, most of
 * them failures. A quarter still rewards trying something hard, at a pace that has to be earned.
 */
export const FAILURE_SHARE = 0.25;

/**
 * Process skill usage and potential level up for a single skill
 *
 * @param outcome whether the try worked, when there was one to judge. Left out, the use counts
 *   in full, as every use did before outcomes were passed.
 */
export const processSkillUsage = (
    character: Character,
    skillId: string,
    outcome: { succeeded?: boolean } = {}
): SkillUsageResult => {
    const skill = SKILLS[skillId];
    if (!skill) {
        throw new Error(`Unknown skill: ${skillId}`);
    }

    // Get current skill level (default to 0 if not present)
    const currentSkill = character.skills[skillId] || { level: 0, bonus: 0, experience: 0 };
    const currentLevel = currentSkill.level;

    // Check if skill can level up
    if (currentLevel >= SKILL_PROGRESSION.MAX_LEVEL) {
        return {
            skillId,
            skillName: skill.name,
            oldLevel: currentLevel,
            newLevel: currentLevel,
            leveledUp: false,
            chanceToLevelUp: 0,
            actualRoll: 0,
            isMaxLevel: true
        };
    }

    // Calculate chance and roll for level up
    const chanceToLevelUp = calculateLevelUpChance(currentLevel)
        * (outcome.succeeded === false ? FAILURE_SHARE : 1);
    const actualRoll = Math.random() * 100;
    const leveledUp = actualRoll < chanceToLevelUp;

    const newLevel = leveledUp ? currentLevel + 1 : currentLevel;

    // Update character's skill if leveled up
    if (leveledUp) {
        if (!character.skills[skillId]) {
            character.skills[skillId] = { level: 0, bonus: 0, experience: 0 };
        }
        character.skills[skillId].level = newLevel;
        character.skills[skillId].experience += 1;
    } else {
        // Still gain some experience even if not leveling up
        if (!character.skills[skillId]) {
            character.skills[skillId] = { level: 0, bonus: 0, experience: 0 };
        }
        /*
         * Rounded as it is added, not where it is shown.
         *
         * A tenth is not representable in binary, so three hundred of them accumulate into
         * `32.50000000000001` — which is what a player saw on a skill card. Rounding at the
         * display would fix that card and leave the next one to be written showing it again,
         * and would leave comparisons against the stored value subtly wrong for ever.
         */
        character.skills[skillId].experience =
            Math.round((character.skills[skillId].experience + 0.1) * 10) / 10;
    }

    return {
        skillId,
        skillName: skill.name,
        oldLevel: currentLevel,
        newLevel,
        leveledUp,
        chanceToLevelUp,
        actualRoll,
        isMaxLevel: newLevel >= SKILL_PROGRESSION.MAX_LEVEL
    };
};

/**
 * Process multiple skill usages (for complex actions that use multiple skills)
 */
export const processMultipleSkillUsage = (
    character: Character,
    skillIds: string[]
): SkillProgressionResult => {
    const skillsUsed: SkillUsageResult[] = [];
    let totalLevelUps = 0;

    for (const skillId of skillIds) {
        const result = processSkillUsage(character, skillId);
        skillsUsed.push(result);
        if (result.leveledUp) {
            totalLevelUps++;
        }
    }

    return {
        character,
        skillsUsed,
        totalLevelUps
    };
};

/**
 * Get current skill level for a character (with fallback to 0)
 */
export const getCharacterSkillLevel = (character: Character, skillId: string): number => {
    return character.skills[skillId]?.level || 0;
};

/**
 * Get current skill bonus for a character (level + equipment/racial bonuses)
 */
export const getCharacterSkillBonus = (character: Character, skillId: string): number => {
    const characterSkill = character.skills[skillId];
    if (!characterSkill) return 0;

    const levelBonus = getSkillBonus(characterSkill.level);
    const additionalBonus = characterSkill.bonus || 0;

    return levelBonus + additionalBonus;
};

/**
 * Initialize skills for a new character based on class and background
 */
export const initializeCharacterSkills = (): CharacterSkills => {
    const skills: CharacterSkills = {};

    // TODO: Add class and background skill bonuses
    // For now, all skills start at level 0
    // This will be expanded when we define class/background skill bonuses

    return skills;
};

/**
 * Apply background bonuses to character skills
 */
export const applyBackgroundSkillBonuses = (
    skills: CharacterSkills,
    backgroundId: string
): CharacterSkills => {
    // TODO: Implement background-specific skill bonuses
    // Each background should grant +1 to 2-3 appropriate skills

    switch (backgroundId) {
        case 'soldier':
            skills.melee_weapons = skills.melee_weapons || { level: 0, bonus: 0, experience: 0 };
            skills.melee_weapons.level = Math.min(
                (skills.melee_weapons.level || 0) + SKILL_PROGRESSION.MAX_BACKGROUND_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );

            skills.athletics = skills.athletics || { level: 0, bonus: 0, experience: 0 };
            skills.athletics.level = Math.min(
                (skills.athletics.level || 0) + SKILL_PROGRESSION.MAX_BACKGROUND_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );
            break;

        case 'scholar':
            skills.investigation = skills.investigation || { level: 0, bonus: 0, experience: 0 };
            skills.investigation.level = Math.min(
                (skills.investigation.level || 0) + SKILL_PROGRESSION.MAX_BACKGROUND_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );

            skills.history = skills.history || { level: 0, bonus: 0, experience: 0 };
            skills.history.level = Math.min(
                (skills.history.level || 0) + SKILL_PROGRESSION.MAX_BACKGROUND_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );
            break;

        case 'criminal':
            skills.stealth = skills.stealth || { level: 0, bonus: 0, experience: 0 };
            skills.stealth.level = Math.min(
                (skills.stealth.level || 0) + SKILL_PROGRESSION.MAX_BACKGROUND_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );

            skills.sleight_of_hand = skills.sleight_of_hand || { level: 0, bonus: 0, experience: 0 };
            skills.sleight_of_hand.level = Math.min(
                (skills.sleight_of_hand.level || 0) + SKILL_PROGRESSION.MAX_BACKGROUND_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );
            break;

        // Add more backgrounds as needed
        default:
            break;
    }

    return skills;
};

/**
 * Apply class bonuses to character skills
 */
export const applyClassSkillBonuses = (
    skills: CharacterSkills,
    classId: string
): CharacterSkills => {
    // TODO: Implement class-specific skill bonuses
    // Each class should grant +1 to 2-3 appropriate skills

    switch (classId) {
        case 'fighter':
            skills.melee_weapons = skills.melee_weapons || { level: 0, bonus: 0, experience: 0 };
            skills.melee_weapons.level = Math.min(
                (skills.melee_weapons.level || 0) + SKILL_PROGRESSION.MAX_CLASS_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );

            skills.shields = skills.shields || { level: 0, bonus: 0, experience: 0 };
            skills.shields.level = Math.min(
                (skills.shields.level || 0) + SKILL_PROGRESSION.MAX_CLASS_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );
            break;

        case 'rogue':
            skills.stealth = skills.stealth || { level: 0, bonus: 0, experience: 0 };
            skills.stealth.level = Math.min(
                (skills.stealth.level || 0) + SKILL_PROGRESSION.MAX_CLASS_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );

            skills.sleight_of_hand = skills.sleight_of_hand || { level: 0, bonus: 0, experience: 0 };
            skills.sleight_of_hand.level = Math.min(
                (skills.sleight_of_hand.level || 0) + SKILL_PROGRESSION.MAX_CLASS_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );
            break;

        case 'wizard':
            skills.arcana = skills.arcana || { level: 0, bonus: 0, experience: 0 };
            skills.arcana.level = Math.min(
                (skills.arcana.level || 0) + SKILL_PROGRESSION.MAX_CLASS_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );

            skills.investigation = skills.investigation || { level: 0, bonus: 0, experience: 0 };
            skills.investigation.level = Math.min(
                (skills.investigation.level || 0) + SKILL_PROGRESSION.MAX_CLASS_BONUS,
                SKILL_PROGRESSION.MAX_LEVEL
            );
            break;

        // Add more classes as needed
        default:
            break;
    }

    return skills;
};

/**
 * Format skill progression result for display
 */
export const formatSkillProgressionMessage = (results: SkillUsageResult[]): string[] => {
    const messages: string[] = [];

    results.forEach(result => {
        if (result.leveledUp) {
            messages.push(
                `🎉 ${result.skillName} increased from level ${result.oldLevel} to ${result.newLevel}! ` +
                `(${result.chanceToLevelUp.toFixed(1)}% chance, rolled ${result.actualRoll.toFixed(1)})`
            );
        } else if (result.isMaxLevel) {
            messages.push(`⭐ ${result.skillName} is already at maximum level (${result.oldLevel})`);
        } else {
            messages.push(
                `${result.skillName} didn't level up ` +
                `(${result.chanceToLevelUp.toFixed(1)}% chance, rolled ${result.actualRoll.toFixed(1)})`
            );
        }
    });

    return messages;
};
