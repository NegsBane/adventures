import { Character } from '../types/Character';
import {
    SKILLS,
    getSkillBonus,
    getUntrainedPenalty,
    getSkillLevelDescription
} from '../types/Skills';
import {
    processSkillUsage,
    SkillUsageResult,
    formatSkillProgressionMessage
} from './SkillProgression';
import { getWeightSkillPenalty } from './WeightSystem';
import { injuryAttributePenalty } from './Injuries';
import { conditionAttributePenalty } from '../../magic/utils/Conditions';
import { fedAttributeBonus } from '../../crafting/utils/Fed';

/**
 * Enhanced Skill Check System - Opposed Roll Framework
 * 
 * This system handles opposed skill checks using d100 rolls with comprehensive skill support.
 * Every check involves a Checker vs Opposer comparison.
 * 
 * Formula: Attribute + Skill Bonus + Equipment/Situational Bonuses + d100
 * Higher total wins, ties go to the Opposer.
 */

// Common difficulty values for static challenges (backward compatibility)
export enum DifficultyClass {
    TRIVIAL = 5,
    EASY = 10,
    MODERATE = 15,
    HARD = 20,
    VERY_HARD = 25,
    NEARLY_IMPOSSIBLE = 30
}

// Enum for different types of skill checks (for categorization)
export enum SkillCheckType {
    ATTRIBUTE = 'attribute',           // Raw attribute check (e.g., Strength vs Door)
    COMBAT = 'combat',                 // Combat checks (Attack vs Defense)
    SOCIAL = 'social',                 // Social interactions (Persuasion vs Will)
    STEALTH = 'stealth',              // Stealth vs Perception
    CUSTOM = 'custom'                 // Custom opposed checks
}

// Represents one side of an opposed check (either Checker or Opposer)
export interface SkillCheckParticipant {
    name: string;                      // Name of the participant (for display)
    attribute: number;                 // Base attribute value
    skill?: number;                    // Skill bonus (if applicable)
    bonuses?: number;                  // Additional bonuses (equipment, situational, etc.)
    description?: string;              // Description of what this participant represents
}

// Parameters for performing an opposed skill check
export interface OpposedSkillCheckParams {
    type: SkillCheckType;
    checker: SkillCheckParticipant;    // The active participant (usually the character)
    opposer: SkillCheckParticipant;    // The opposing force (door, enemy, etc.)
    description?: string;              // Overall description of the check
}

// Result of an opposed skill check
export interface OpposedSkillCheckResult {
    success: boolean;                  // Did the checker win?
    checker: {
        roll: number;                  // d100 roll
        attribute: number;             // Attribute value
        skill: number;                 // Skill bonus (0 if none)
        bonuses: number;               // Total bonuses (0 if none)
        total: number;                 // Final total
    };
    opposer: {
        roll: number;                  // d100 roll
        attribute: number;             // Attribute value
        skill: number;                 // Skill bonus (0 if none)
        bonuses: number;               // Total bonuses (0 if none)
        total: number;                 // Final total
    };
    margin: number;                    // Difference between totals (positive = checker wins)
    description: string;               // Human-readable description
    tie: boolean;                      // Was it a tie? (opposer wins ties)
}

/**
 * Performs an opposed skill check between a checker and opposer
 * 
 * @param params - The opposed skill check parameters
 * @returns OpposedSkillCheckResult with all details of both sides
 */
export const performOpposedSkillCheck = (params: OpposedSkillCheckParams): OpposedSkillCheckResult => {
    // Roll d100 for both participants
    const checkerRoll = rollD100();
    const opposerRoll = rollD100();

    // Calculate totals for checker
    const checkerAttribute = params.checker.attribute;
    const checkerSkill = params.checker.skill || 0;
    const checkerBonuses = params.checker.bonuses || 0;
    const checkerTotal = checkerAttribute + checkerSkill + checkerBonuses + checkerRoll;

    // Calculate totals for opposer
    const opposerAttribute = params.opposer.attribute;
    const opposerSkill = params.opposer.skill || 0;
    const opposerBonuses = params.opposer.bonuses || 0;
    const opposerTotal = opposerAttribute + opposerSkill + opposerBonuses + opposerRoll;

    // Determine winner (ties go to opposer)
    const margin = checkerTotal - opposerTotal;
    const success = margin > 0;
    const tie = margin === 0;

    return {
        success,
        checker: {
            roll: checkerRoll,
            attribute: checkerAttribute,
            skill: checkerSkill,
            bonuses: checkerBonuses,
            total: checkerTotal
        },
        opposer: {
            roll: opposerRoll,
            attribute: opposerAttribute,
            skill: opposerSkill,
            bonuses: opposerBonuses,
            total: opposerTotal
        },
        margin,
        description: params.description || `${params.checker.name} vs ${params.opposer.name}`,
        tie
    };
};

/**
 * Legacy function for backward compatibility - converts to opposed check format
 * This allows existing code to continue working while we transition
 */
export const performSkillCheck = (params: {
    character: Character;
    type: SkillCheckType;
    attribute?: keyof Character['attributes'];
    difficulty?: number;
    modifier?: number;
    description?: string;
}): OpposedSkillCheckResult => {
    // Convert legacy format to opposed check
    const checker: SkillCheckParticipant = {
        name: params.character.name,
        attribute: params.attribute ? params.character.attributes[params.attribute] : 10,
        skill: 0, // No skill in legacy format
        bonuses: params.modifier || 0,
        description: `${params.character.name}'s ${params.attribute || 'generic'} check`
    };

    const opposer: SkillCheckParticipant = {
        name: 'Challenge',
        attribute: params.difficulty || 15, // Use difficulty as opposer's base value
        skill: 0,
        bonuses: 0,
        description: 'Static challenge'
    };

    return performOpposedSkillCheck({
        type: params.type,
        checker,
        opposer,
        description: params.description
    });
};

/**
 * Rolls a d100 (1-100)
 */
/**
 * A d100.
 *
 * Takes an injectable source so a caller can make a check deterministic. `Combat` advertised
 * a `rollFn` "injectable for deterministic tests" but only threaded it into the *damage*
 * roll — whether an attack landed stayed genuinely random, so no combat test could be
 * exact, and one written against it turned out flaky.
 */
const rollD100 = (roll: () => number = Math.random): number => {
    return Math.floor(roll() * 100) + 1;
};

/**
 * Points on the d100 for each point of bonus or of difficulty.
 *
 * Bonuses (an attribute, a skill level, a circumstance) and difficulties (13 to tend a wound,
 * 18 for a stout lock) are written in small numbers, the size a person can reason about. A d100
 * against them unscaled was the old map check: *"99 against 106"*, where a difficulty of 13 moved
 * the odds by a few percent and every attempt was a coin flip. Five to a point makes each point
 * worth five percent, which is what the same numbers were worth on the d20 the job checks used.
 */
export const CHECK_STEP = 5;

/** A d100 against a fixed difficulty, with the arithmetic kept for saying out loud. */
export interface DifficultyRoll {
    /** The die, 1 to 100. */
    roll: number;
    /** What the bonus added, in points on the die. */
    added: number;
    /** The die and the bonus. */
    total: number;
    /** What it had to reach. */
    needed: number;
    /** Reaching it is enough. */
    passed: boolean;
    margin: number;
}

/**
 * The one way the game tests somebody against something that does not roll back.
 *
 * A job's *"Arcana, 13 or better"*, a lock, a wound to tend, a trap underfoot: all of them a
 * d100 plus five a point of bonus, against five a point of difficulty. The chance is within a
 * few percent of what the d20 gave, `(21 − difficulty + bonus)` in twenty: a bonus of 3 against
 * 13 was 55% and is 51%. On the scale the rest of the game rolls on, so there is one kind of
 * number in the log rather than two.
 *
 * Contests between two sides that both roll — a blow against a guard, a spell against a save —
 * stay `performOpposedSkillCheck`: there the other side has a die of its own.
 */
export const rollAgainst = (
    bonus: number,
    difficulty: number,
    roll: () => number = Math.random
): DifficultyRoll => {
    const die = rollD100(roll);
    const added = Math.round(bonus * CHECK_STEP);
    const total = die + added;
    const needed = Math.round(difficulty * CHECK_STEP);
    return { roll: die, added, total, needed, passed: total >= needed, margin: total - needed };
};

/**
 * The arithmetic, for the log: *"47 + 35 = 82 against 65"*. The die and what was brought to it
 * are said apart, because a total alone does not tell a player whether the dice or the skill
 * let them down.
 */
export const describeRoll = (rolled: DifficultyRoll): string =>
    `${rolled.roll} ${rolled.added < 0 ? '−' : '+'} ${Math.abs(rolled.added)} = ${rolled.total}`
    + ` against ${rolled.needed}`;

/**
 * Creates a skill check participant from a character and attribute
 */
export const createCharacterParticipant = (
    character: Character,
    attribute: keyof Character['attributes'],
    skill?: number,
    bonuses?: number
): SkillCheckParticipant => {
    return {
        name: character.name,
        // Injuries and conditions reduce the attribute, and the last meal and drink raise it,
        // at the point of use rather than being written into `attributes`, so lifting any of
        // them restores the character exactly.
        attribute: character.attributes[attribute]
            + injuryAttributePenalty(character, attribute)
            + conditionAttributePenalty(character, attribute)
            + fedAttributeBonus(character, attribute),
        skill: skill || 0,
        bonuses: bonuses || 0,
        description: `${character.name}'s ${attribute} check`
    };
};

/**
 * Creates a static challenge participant (like a door, trap, etc.)
 */
export const createStaticParticipant = (
    name: string,
    baseValue: number,
    bonuses?: number,
    description?: string
): SkillCheckParticipant => {
    return {
        name,
        attribute: baseValue,
        skill: 0,
        bonuses: bonuses || 0,
        description: description || `${name} resistance`
    };
};

/**
 * Helper function to create common door-breaking scenarios
 */
export const createDoorBreakCheck = (
    character: Character,
    doorArmorClass: number,
    difficultyBonus: number = 0
): OpposedSkillCheckParams => {
    const checker = createCharacterParticipant(character, 'strength');
    const opposer = createStaticParticipant('Heavy Door', doorArmorClass, difficultyBonus, 'Door\'s structural integrity');

    return {
        type: SkillCheckType.ATTRIBUTE,
        checker,
        opposer,
        description: `${character.name} attempts to break down the door`
    };
};

/**
 * Helper function to create combat attack scenarios
 */
export const createCombatAttackCheck = (
    attacker: Character,
    attackerWeaponSkill: number,
    defender: Character,
    defenderDodgeSkill: number,
    defenderArmorBonus: number
): OpposedSkillCheckParams => {
    const checker = createCharacterParticipant(attacker, 'strength', attackerWeaponSkill);
    const opposer = createCharacterParticipant(defender, 'dexterity', defenderDodgeSkill, defenderArmorBonus);

    return {
        type: SkillCheckType.COMBAT,
        checker,
        opposer,
        description: `${attacker.name} attacks ${defender.name}`
    };
}

/**
 * Enhanced skill check functions using the comprehensive skill system
 */

// Enhanced participant that can include skill information
export interface EnhancedSkillCheckParticipant extends SkillCheckParticipant {
    skillId?: string;                  // ID of the skill being used
    skillLevel?: number;              // Character's level in this skill
    equipmentBonus?: number;          // Bonus from equipped items
    situationalBonus?: number;        // Environmental or circumstantial bonuses
    untrainedPenalty?: number;        // Penalty for using untrained skills
    weightPenalty?: number;           // Penalty from carrying too much weight
}

// Enhanced result that includes skill details and progression
export interface EnhancedSkillCheckResult extends OpposedSkillCheckResult {
    checkerSkillInfo?: {
        skillName: string;
        skillLevel: string;
        skillBonus: number;
        untrainedPenalty: number;
        equipmentBonus: number;
        situationalBonus: number;
        weightPenalty: number;
    };
    opposerSkillInfo?: {
        skillName: string;
        skillLevel: string;
        skillBonus: number;
        untrainedPenalty: number;
        equipmentBonus: number;
        situationalBonus: number;
        weightPenalty: number;
    };
    skillProgression?: {
        character: Character;
        skillUsed?: SkillUsageResult;
        progressionMessages: string[];
    };
}

/**
 * Performs an enhanced skill check with full skill system support and progression
 */
export const performEnhancedSkillCheck = (params: {
    type: SkillCheckType;
    checker: EnhancedSkillCheckParticipant;
    opposer: EnhancedSkillCheckParticipant;
    description?: string;
    character?: Character; // Optional character for skill progression
    /** Injectable randomness, so a caller can make the whole check deterministic. */
    rollFn?: () => number;
}): EnhancedSkillCheckResult => {
    // Roll d100 for both participants
    const checkerRoll = rollD100(params.rollFn);
    const opposerRoll = rollD100(params.rollFn);

    // Calculate checker's skill bonus
    const checkerSkillInfo = calculateSkillInfo(params.checker);
    const checkerTotal = params.checker.attribute +
        checkerSkillInfo.totalBonus +
        checkerRoll;

    // Calculate opposer's skill bonus
    const opposerSkillInfo = calculateSkillInfo(params.opposer);
    const opposerTotal = params.opposer.attribute +
        opposerSkillInfo.totalBonus +
        opposerRoll;

    // Determine winner (ties go to opposer)
    const margin = checkerTotal - opposerTotal;
    const success = margin > 0;
    const tie = margin === 0;

    // Process skill progression if character is provided and skill was used
    let skillProgression: EnhancedSkillCheckResult['skillProgression'] = undefined;
    if (params.character && params.checker.skillId) {
        const skillUsed = processSkillUsage(params.character, params.checker.skillId, { succeeded: success });
        const progressionMessages = formatSkillProgressionMessage([skillUsed]);

        skillProgression = {
            character: params.character,
            skillUsed,
            progressionMessages
        };
    }

    return {
        success,
        checker: {
            roll: checkerRoll,
            attribute: params.checker.attribute,
            skill: checkerSkillInfo.totalBonus,
            bonuses: 0, // Included in skill calculation
            total: checkerTotal
        },
        opposer: {
            roll: opposerRoll,
            attribute: params.opposer.attribute,
            skill: opposerSkillInfo.totalBonus,
            bonuses: 0, // Included in skill calculation
            total: opposerTotal
        },
        margin,
        description: params.description || `${params.checker.name} vs ${params.opposer.name}`,
        tie,
        checkerSkillInfo: params.checker.skillId ? {
            skillName: SKILLS[params.checker.skillId]?.name || 'Unknown Skill',
            skillLevel: getSkillLevelDescription(params.checker.skillLevel || 0),
            skillBonus: checkerSkillInfo.skillBonus,
            untrainedPenalty: checkerSkillInfo.untrainedPenalty,
            equipmentBonus: checkerSkillInfo.equipmentBonus,
            situationalBonus: checkerSkillInfo.situationalBonus,
            weightPenalty: checkerSkillInfo.weightPenalty
        } : undefined,
        opposerSkillInfo: params.opposer.skillId ? {
            skillName: SKILLS[params.opposer.skillId]?.name || 'Unknown Skill',
            skillLevel: getSkillLevelDescription(params.opposer.skillLevel || 0),
            skillBonus: opposerSkillInfo.skillBonus,
            untrainedPenalty: opposerSkillInfo.untrainedPenalty,
            equipmentBonus: opposerSkillInfo.equipmentBonus,
            situationalBonus: opposerSkillInfo.situationalBonus,
            weightPenalty: opposerSkillInfo.weightPenalty
        } : undefined,
        skillProgression
    };
};

/**
 * A skill against a fixed difficulty, with everything the participant brings — see `rollAgainst`.
 *
 * Shaped like the opposed result so the places that read one read this: `checker.total` is the
 * die and the bonus, `opposer.total` is what it had to reach.
 */
export const performDifficultyCheck = (params: {
    checker: EnhancedSkillCheckParticipant;
    /** In the small numbers bonuses are written in: 13 to tend a wound. */
    difficulty: number;
    description?: string;
    /** Whose skill grows from trying. */
    character?: Character;
    rollFn?: () => number;
}): EnhancedSkillCheckResult & { rolled: DifficultyRoll } => {
    const info = calculateSkillInfo(params.checker);
    const rolled = rollAgainst(params.checker.attribute + info.totalBonus, params.difficulty, params.rollFn);

    let skillProgression: EnhancedSkillCheckResult['skillProgression'] = undefined;
    if (params.character && params.checker.skillId) {
        const skillUsed = processSkillUsage(params.character, params.checker.skillId, {
            succeeded: rolled.passed
        });
        skillProgression = {
            character: params.character,
            skillUsed,
            progressionMessages: formatSkillProgressionMessage([skillUsed])
        };
    }

    return {
        success: rolled.passed,
        checker: {
            roll: rolled.roll,
            attribute: params.checker.attribute,
            skill: info.totalBonus,
            bonuses: 0,
            total: rolled.total
        },
        opposer: {
            roll: 0,
            attribute: params.difficulty,
            skill: 0,
            bonuses: 0,
            total: rolled.needed
        },
        margin: rolled.margin,
        description: params.description || params.checker.name,
        tie: rolled.margin === 0,
        rolled,
        skillProgression
    };
};

/**
 * Calculate total skill bonus and breakdown
 */
const calculateSkillInfo = (participant: EnhancedSkillCheckParticipant) => {
    const skillBonus = participant.skillLevel ? getSkillBonus(participant.skillLevel) : 0;
    const untrainedPenalty = participant.untrainedPenalty || 0;
    const equipmentBonus = participant.equipmentBonus || 0;
    const situationalBonus = participant.situationalBonus || 0;
    const weightPenalty = participant.weightPenalty || 0;

    return {
        skillBonus,
        untrainedPenalty,
        equipmentBonus,
        situationalBonus,
        weightPenalty,
        totalBonus: skillBonus + untrainedPenalty + equipmentBonus + situationalBonus + weightPenalty
    };
};

/**
 * Creates an enhanced character participant with skill lookup
 */
export const createEnhancedCharacterParticipant = (
    character: Character,
    attribute: keyof Character['attributes'],
    skillId?: string,
    equipmentBonus?: number,
    situationalBonus?: number,
    items?: Array<{ id: string; name: string; weight: number; category: string }>
): EnhancedSkillCheckParticipant => {
    let skillLevel = 0;
    let untrainedPenalty = 0;

    if (skillId) {
        const skill = SKILLS[skillId];
        const characterSkill = character.skills[skillId];

        if (characterSkill) {
            skillLevel = characterSkill.level;
        } else if (skill && !skill.untrained) {
            untrainedPenalty = getUntrainedPenalty(skill, false);
        }
    }

    // Calculate weight penalty if items are provided
    const weightPenalty = items ? getWeightSkillPenalty(character, items) : 0;

    return {
        name: character.name,
        // Injuries and conditions reduce the attribute, and the last meal and drink raise it,
        // at the point of use rather than being written into `attributes`, so lifting any of
        // them restores the character exactly.
        attribute: character.attributes[attribute]
            + injuryAttributePenalty(character, attribute)
            + conditionAttributePenalty(character, attribute)
            + fedAttributeBonus(character, attribute),
        skillId,
        skillLevel,
        equipmentBonus: equipmentBonus || 0,
        situationalBonus: situationalBonus || 0,
        untrainedPenalty,
        weightPenalty,
        description: skillId ?
            `${character.name}'s ${SKILLS[skillId]?.name || 'unknown skill'} check` :
            `${character.name}'s ${attribute} check`
    };
};

/**
 * Helper function for skill-based door breaking
 */
export const createSkillBasedDoorBreakCheck = (
    character: Character,
    doorArmorClass: number,
    difficultyBonus: number = 0,
    equipmentBonus: number = 0,
    items?: Array<{ id: string; name: string; weight: number; category: string }>
): { type: SkillCheckType; checker: EnhancedSkillCheckParticipant; opposer: EnhancedSkillCheckParticipant; description: string } => {
    const checker = createEnhancedCharacterParticipant(
        character,
        'strength',
        'athletics',
        equipmentBonus,
        0, // situationalBonus
        items
    );

    const opposer: EnhancedSkillCheckParticipant = {
        name: 'Heavy Door',
        attribute: doorArmorClass,
        bonuses: difficultyBonus,
        description: 'Door\'s structural integrity'
    };

    return {
        type: SkillCheckType.ATTRIBUTE,
        checker,
        opposer,
        description: `${character.name} attempts to break down the door using Athletics`
    };
};

/**
 * Helper function for stealth vs perception checks
 */
export const createStealthVsPerceptionCheck = (
    stealthCharacter: Character,
    perceptiveCharacter: Character,
    environmentalModifier: number = 0
): { type: SkillCheckType; checker: EnhancedSkillCheckParticipant; opposer: EnhancedSkillCheckParticipant; description: string } => {
    const checker = createEnhancedCharacterParticipant(
        stealthCharacter,
        'dexterity',
        'stealth',
        0,
        environmentalModifier
    );

    const opposer = createEnhancedCharacterParticipant(
        perceptiveCharacter,
        'intuition',
        'perception'
    );

    return {
        type: SkillCheckType.STEALTH,
        checker,
        opposer,
        description: `${stealthCharacter.name} attempts to sneak past ${perceptiveCharacter.name}`
    };
};

/**
 * Helper function for persuasion checks
 */
export const createPersuasionCheck = (
    persuader: Character,
    target: Character,
    relationshipBonus: number = 0
): { type: SkillCheckType; checker: EnhancedSkillCheckParticipant; opposer: EnhancedSkillCheckParticipant; description: string } => {
    const checker = createEnhancedCharacterParticipant(
        persuader,
        'charisma',
        'persuasion',
        0,
        relationshipBonus
    );

    const opposer = createEnhancedCharacterParticipant(
        target,
        'intuition',
        'insight'
    );

    return {
        type: SkillCheckType.SOCIAL,
        checker,
        opposer,
        description: `${persuader.name} attempts to persuade ${target.name}`
    };
};

/**
 * Helper function for combat skill checks (enhanced)
 */
export const createEnhancedCombatCheck = (
    attacker: Character,
    defender: Character,
    attackerWeaponBonus: number = 0,
    defenderArmorBonus: number = 0,
    items?: Array<{ id: string; name: string; weight: number; category: string }>,
    /**
     * Circumstance, as opposed to equipment.
     *
     * The two participants have always had a `situationalBonus` and this function has
     * always passed `0` into both. Creature traits are the first thing with something to
     * say there: fighting in a pack is a circumstance, and so is being hard to see.
     *
     * Deliberately **not** folded into the equipment bonuses, which would be the shorter
     * change. `defenderArmorBonus` is read twice by `resolveAttack` — once to make a blow
     * miss and again to reduce what gets through — so adding elusiveness to it would
     * quietly make a blurred creature take less damage as well as being harder to hit,
     * which is two defences for one trait.
     */
    situational: { attacker?: number; defender?: number } = {},
    /**
     * Which weapon skill the blow is rolled with, and so which attribute backs it — a
     * swing is Strength and `melee_weapons`, a shot or a throw is Dexterity and
     * `ranged_weapons`. Which one an attack is lives with the weapon and the distance;
     * see `attackSkillOf` in `game-map/utils/Reach.ts`.
     */
    skill: 'melee_weapons' | 'ranged_weapons' = 'melee_weapons'
): { type: SkillCheckType; checker: EnhancedSkillCheckParticipant; opposer: EnhancedSkillCheckParticipant; description: string } => {
    const checker = createEnhancedCharacterParticipant(
        attacker,
        skill === 'ranged_weapons' ? 'dexterity' : 'strength',
        skill,
        attackerWeaponBonus,
        situational.attacker ?? 0,
        items
    );

    const opposer = createEnhancedCharacterParticipant(
        defender,
        'dexterity',
        'dodge',
        defenderArmorBonus,
        situational.defender ?? 0,
        items
    );

    return {
        type: SkillCheckType.COMBAT,
        checker,
        opposer,
        description: `${attacker.name} attacks ${defender.name}`
    };
};
