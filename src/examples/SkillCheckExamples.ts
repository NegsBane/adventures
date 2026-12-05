/**
 * Example Game Usage of Skill Check System
 * 
 * This file demonstrates how the game would use the opposed skill check system
 * when it needs to perform various checks for characters.
 */

import {
    performOpposedSkillCheck,
    performSkillCheck,
    SkillCheckType,
    DifficultyClass,
    OpposedSkillCheckResult,
    createStaticParticipant,
    createSkillBasedDoorBreakCheck,
    createEnhancedCombatCheck,
    createEnhancedCharacterParticipant
} from '../features/character-builder/utils/SkillCheckSystem';
import { Character } from '../features/character-builder/types/Character';
import { Item } from '../features/items/types/Item';

/**
 * Example: Player tries to break down a door (using enhanced helper function with weight penalties)
 */
export const exampleBreakDownDoor = (character: Character, items: Item[] = []): OpposedSkillCheckResult => {
    const checkParams = createSkillBasedDoorBreakCheck(character, 10, 5, 0, items); // Door AC 10, +5 difficulty, no equipment bonus
    return performOpposedSkillCheck(checkParams);
};

/**
 * Example: Player tries to pick a lock (using enhanced system with weight penalties)
 */
export const examplePickLock = (character: Character, items: Item[] = []): OpposedSkillCheckResult => {
    const checker = createEnhancedCharacterParticipant(character, 'dexterity', 'lockpicking', 0, 0, items);
    const opposer = createStaticParticipant('Complex Lock', 20, 10, 'Lock\'s complexity');

    return performOpposedSkillCheck({
        type: SkillCheckType.ATTRIBUTE,
        checker,
        opposer,
        description: `${character.name} attempts to pick the complex lock`
    });
};

/**
 * Example: Rogue tries to sneak past guards (with weight penalties)
 */
export const exampleStealth = (character: Character, items: Item[] = []): OpposedSkillCheckResult => {
    const checker = createEnhancedCharacterParticipant(character, 'dexterity', 'stealth', 0, -2, items); // -2 for alert guards
    const opposer = createStaticParticipant('Alert Guards', 15, 5, 'Guards\' perception');

    return performOpposedSkillCheck({
        type: SkillCheckType.STEALTH,
        checker,
        opposer,
        description: `${character.name} tries to sneak past the alert guards`
    });
};

/**
 * Example: Character makes a saving throw against poison (legacy function - no weight penalties applied)
 */
export const examplePoisonSave = (character: Character): OpposedSkillCheckResult => {
    return performSkillCheck({
        character,
        type: SkillCheckType.ATTRIBUTE,
        attribute: 'constitution',
        difficulty: DifficultyClass.HARD,
        description: `${character.name} resists the effects of poison`
    });
};

/**
 * Example: Combat - Character attacks Monster (using enhanced helper function with weight penalties)
 */
export const exampleCombatAttack = (attacker: Character, defender: Character, items: Item[] = []): OpposedSkillCheckResult => {
    const checkParams = createEnhancedCombatCheck(
        attacker,
        defender,
        8,  // Attacker's weapon bonus
        5,  // Defender's armor bonus
        items
    );
    return performOpposedSkillCheck(checkParams);
};

/**
 * How the game would handle a skill check result
 */
export const handleSkillCheckResult = (result: OpposedSkillCheckResult): void => {
    console.log('=== Opposed Skill Check Result ===');
    console.log(`Description: ${result.description}`);
    console.log(`Checker: ${result.checker.total} (${result.checker.attribute} + ${result.checker.skill} + ${result.checker.bonuses} + ${result.checker.roll})`);
    console.log(`Opposer: ${result.opposer.total} (${result.opposer.attribute} + ${result.opposer.skill} + ${result.opposer.bonuses} + ${result.opposer.roll})`);
    console.log(`Margin: ${result.margin > 0 ? '+' : ''}${result.margin}`);
    console.log(`Result: ${result.success ? 'SUCCESS' : 'FAILURE'}`);

    if (result.tie) {
        console.log('🤝 TIE - Opposer wins!');
    }

    console.log('===================================');
};

/**
 * Example game event that uses skill checks (updated to support weight penalties)
 */
export const handleGameEvent = (character: Character, eventType: string, items: Item[] = [], opponent?: Character): void => {
    let result: OpposedSkillCheckResult;

    switch (eventType) {
        case 'break_door':
            result = exampleBreakDownDoor(character, items);
            break;
        case 'pick_lock':
            result = examplePickLock(character, items);
            break;
        case 'stealth':
            result = exampleStealth(character, items);
            break;
        case 'poison_save':
            result = examplePoisonSave(character);
            break;
        case 'combat_attack':
            if (opponent) {
                result = exampleCombatAttack(character, opponent, items);
            } else {
                // Default to breaking down door if no opponent
                result = exampleBreakDownDoor(character, items);
            }
            break;
        default:
            // Default custom check
            result = performSkillCheck({
                character,
                type: SkillCheckType.CUSTOM,
                attribute: 'strength',
                difficulty: DifficultyClass.MODERATE,
                description: 'Generic skill check'
            });
    }

    handleSkillCheckResult(result);

    // Game would then apply the results:
    // - Success: Character succeeds at the action
    // - Failure: Character fails, possibly with consequences
    // - Margin: Degree of success/failure determines additional effects
};
