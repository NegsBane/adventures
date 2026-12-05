import {
    SkillCheckType,
    DifficultyClass,
    performOpposedSkillCheck,
    performSkillCheck,
    performEnhancedSkillCheck,
    createCharacterParticipant,
    createStaticParticipant,
    createEnhancedCharacterParticipant,
    createEnhancedCombatCheck,
    createSkillBasedDoorBreakCheck
} from '../SkillCheckSystem';
import { makeCharacter, makeItem } from '../../../../test/characterFactory';

/**
 * rollD100 is `Math.floor(Math.random() * 100) + 1`, so this maps a desired 1-100 roll
 * back to the Math.random value that produces it.
 *
 * Call order inside performEnhancedSkillCheck is: checker roll, opposer roll, then — only
 * when a character and a skillId are supplied — one more draw inside processSkillUsage.
 */
const d100 = (roll: number) => (roll - 1) / 100;

const mockRolls = (...randomValues: number[]) => {
    let index = 0;
    jest.spyOn(Math, 'random').mockImplementation(() => {
        const value = randomValues[Math.min(index, randomValues.length - 1)];
        index++;
        return value;
    });
};

describe('SkillCheckSystem', () => {
    describe('performOpposedSkillCheck', () => {
        it('totals attribute + skill + bonuses + roll for both sides', () => {
            mockRolls(d100(50), d100(20));

            const result = performOpposedSkillCheck({
                type: SkillCheckType.CUSTOM,
                checker: { name: 'A', attribute: 10, skill: 3, bonuses: 2 },
                opposer: { name: 'B', attribute: 8, skill: 1, bonuses: 0 }
            });

            expect(result.checker.roll).toBe(50);
            expect(result.checker.total).toBe(10 + 3 + 2 + 50);
            expect(result.opposer.roll).toBe(20);
            expect(result.opposer.total).toBe(8 + 1 + 0 + 20);
            expect(result.margin).toBe(65 - 29);
            expect(result.success).toBe(true);
        });

        it('fails when the opposer scores higher', () => {
            mockRolls(d100(10), d100(90));

            const result = performOpposedSkillCheck({
                type: SkillCheckType.CUSTOM,
                checker: { name: 'A', attribute: 10 },
                opposer: { name: 'B', attribute: 10 }
            });

            expect(result.success).toBe(false);
            expect(result.tie).toBe(false);
            expect(result.margin).toBeLessThan(0);
        });

        it('gives ties to the opposer', () => {
            mockRolls(d100(50), d100(50));

            const result = performOpposedSkillCheck({
                type: SkillCheckType.CUSTOM,
                checker: { name: 'A', attribute: 10 },
                opposer: { name: 'B', attribute: 10 }
            });

            expect(result.margin).toBe(0);
            expect(result.tie).toBe(true);
            expect(result.success).toBe(false);
        });

        it('defaults missing skill and bonuses to zero', () => {
            mockRolls(d100(40), d100(40));

            const result = performOpposedSkillCheck({
                type: SkillCheckType.CUSTOM,
                checker: { name: 'A', attribute: 5 },
                opposer: { name: 'B', attribute: 5 }
            });

            expect(result.checker.skill).toBe(0);
            expect(result.checker.bonuses).toBe(0);
            expect(result.checker.total).toBe(45);
        });

        it('falls back to a generated description', () => {
            mockRolls(d100(1), d100(1));

            const result = performOpposedSkillCheck({
                type: SkillCheckType.CUSTOM,
                checker: { name: 'Bob', attribute: 1 },
                opposer: { name: 'Door', attribute: 1 }
            });

            expect(result.description).toBe('Bob vs Door');
        });

        it('keeps rolls within 1-100 across many draws', () => {
            jest.spyOn(Math, 'random').mockRestore();
            for (let i = 0; i < 500; i++) {
                const result = performOpposedSkillCheck({
                    type: SkillCheckType.CUSTOM,
                    checker: { name: 'A', attribute: 0 },
                    opposer: { name: 'B', attribute: 0 }
                });
                expect(result.checker.roll).toBeGreaterThanOrEqual(1);
                expect(result.checker.roll).toBeLessThanOrEqual(100);
                expect(result.opposer.roll).toBeGreaterThanOrEqual(1);
                expect(result.opposer.roll).toBeLessThanOrEqual(100);
            }
        });
    });

    describe('performSkillCheck (legacy adapter)', () => {
        it('uses the difficulty as the opposer attribute', () => {
            mockRolls(d100(50), d100(50));
            const character = makeCharacter({ attributes: { strength: 14 } });

            const result = performSkillCheck({
                character,
                type: SkillCheckType.ATTRIBUTE,
                attribute: 'strength',
                difficulty: DifficultyClass.HARD
            });

            expect(result.checker.attribute).toBe(14);
            expect(result.opposer.attribute).toBe(DifficultyClass.HARD);
        });

        it('applies the modifier as checker bonuses', () => {
            mockRolls(d100(50), d100(50));
            const character = makeCharacter({ attributes: { strength: 10 } });

            const result = performSkillCheck({
                character,
                type: SkillCheckType.ATTRIBUTE,
                attribute: 'strength',
                difficulty: 15,
                modifier: 7
            });

            expect(result.checker.bonuses).toBe(7);
            expect(result.checker.total).toBe(10 + 7 + 50);
        });

        it('defaults attribute to 10 and difficulty to 15 when omitted', () => {
            mockRolls(d100(50), d100(50));

            const result = performSkillCheck({
                character: makeCharacter(),
                type: SkillCheckType.ATTRIBUTE
            });

            expect(result.checker.attribute).toBe(10);
            expect(result.opposer.attribute).toBe(15);
        });
    });

    describe('participant builders', () => {
        it('createCharacterParticipant reads the named attribute', () => {
            const character = makeCharacter({ name: 'Bob', attributes: { dexterity: 17 } });
            const participant = createCharacterParticipant(character, 'dexterity', 3, 2);

            expect(participant).toMatchObject({ name: 'Bob', attribute: 17, skill: 3, bonuses: 2 });
        });

        it('createStaticParticipant builds a challenge', () => {
            const participant = createStaticParticipant('Heavy Door', 15, 5);
            expect(participant).toMatchObject({ name: 'Heavy Door', attribute: 15, skill: 0, bonuses: 5 });
        });
    });

    describe('createEnhancedCharacterParticipant', () => {
        it('reads the skill level the character has', () => {
            const character = makeCharacter();
            character.skills.melee_weapons = { level: 6, bonus: 0, experience: 0 };

            const participant = createEnhancedCharacterParticipant(character, 'strength', 'melee_weapons');

            expect(participant.skillLevel).toBe(6);
            expect(participant.untrainedPenalty).toBe(0);
        });

        it('penalises an untrained, training-only skill', () => {
            // sleight_of_hand is declared untrained: false
            const participant = createEnhancedCharacterParticipant(makeCharacter(), 'dexterity', 'sleight_of_hand');

            expect(participant.skillLevel).toBe(0);
            expect(participant.untrainedPenalty).toBe(-2);
        });

        it('does not penalise a skill usable untrained', () => {
            const participant = createEnhancedCharacterParticipant(makeCharacter(), 'strength', 'melee_weapons');
            expect(participant.untrainedPenalty).toBe(0);
        });

        it('applies the encumbrance penalty when items are supplied (ADR-001)', () => {
            const character = makeCharacter({
                attributes: { strength: 10 },          // capacity 90
                inventoryItems: [{ itemId: 'anvil', quantity: 1 }]
            });
            const items = [makeItem('anvil', 200)];    // overburdened

            const participant = createEnhancedCharacterParticipant(
                character, 'strength', 'melee_weapons', 0, 0, items
            );

            expect(participant.weightPenalty).toBe(-4);
        });

        it('applies no encumbrance penalty when items are omitted', () => {
            const participant = createEnhancedCharacterParticipant(makeCharacter(), 'strength', 'melee_weapons');
            expect(participant.weightPenalty).toBe(0);
        });

        it('carries equipment and situational bonuses through', () => {
            const participant = createEnhancedCharacterParticipant(
                makeCharacter(), 'strength', 'melee_weapons', 3, -1
            );
            expect(participant.equipmentBonus).toBe(3);
            expect(participant.situationalBonus).toBe(-1);
        });
    });

    describe('performEnhancedSkillCheck', () => {
        it('sums every bonus source into the total', () => {
            mockRolls(d100(50), d100(50));
            const character = makeCharacter({ attributes: { strength: 12 } });
            character.skills.melee_weapons = { level: 4, bonus: 0, experience: 0 };

            const checker = createEnhancedCharacterParticipant(character, 'strength', 'melee_weapons', 3, 2);
            const result = performEnhancedSkillCheck({
                type: SkillCheckType.COMBAT,
                checker,
                opposer: { name: 'Dummy', attribute: 0 }
            });

            // attribute 12 + skill 4 + equipment 3 + situational 2 + roll 50
            expect(result.checker.skill).toBe(4 + 3 + 2);
            expect(result.checker.total).toBe(12 + 9 + 50);
        });

        it('subtracts untrained and encumbrance penalties from the total', () => {
            mockRolls(d100(50), d100(50));
            const character = makeCharacter({
                attributes: { dexterity: 10, strength: 10 },
                inventoryItems: [{ itemId: 'anvil', quantity: 1 }]
            });

            const checker = createEnhancedCharacterParticipant(
                character, 'dexterity', 'sleight_of_hand', 0, 0, [makeItem('anvil', 200)]
            );
            const result = performEnhancedSkillCheck({
                type: SkillCheckType.CUSTOM,
                checker,
                opposer: { name: 'Dummy', attribute: 0 }
            });

            // untrained -2, overburdened -4
            expect(result.checker.skill).toBe(-6);
            expect(result.checker.total).toBe(10 - 6 + 50);
        });

        it('populates skill info only for participants with a skill', () => {
            mockRolls(d100(50), d100(50));
            const checker = createEnhancedCharacterParticipant(makeCharacter(), 'strength', 'melee_weapons');

            const result = performEnhancedSkillCheck({
                type: SkillCheckType.COMBAT,
                checker,
                opposer: { name: 'Door', attribute: 10 }
            });

            expect(result.checkerSkillInfo).toBeDefined();
            expect(result.checkerSkillInfo?.skillName).toBe('Melee Weapons');
            expect(result.opposerSkillInfo).toBeUndefined();
        });

        it('runs skill progression when a character is supplied', () => {
            // rolls: checker, opposer, then the progression draw (0 => always levels up)
            mockRolls(d100(50), d100(50), 0);
            const character = makeCharacter();
            const checker = createEnhancedCharacterParticipant(character, 'strength', 'melee_weapons');

            const result = performEnhancedSkillCheck({
                type: SkillCheckType.COMBAT,
                checker,
                opposer: { name: 'Door', attribute: 10 },
                character
            });

            expect(result.skillProgression).toBeDefined();
            expect(result.skillProgression?.skillUsed?.leveledUp).toBe(true);
            expect(result.skillProgression?.progressionMessages.length).toBeGreaterThan(0);
        });

        it('does not level a skill when the progression roll fails', () => {
            // 0.99 => roll of 99, above every level-up chance
            mockRolls(d100(50), d100(50), 0.99);
            const character = makeCharacter();
            const checker = createEnhancedCharacterParticipant(character, 'strength', 'melee_weapons');

            const result = performEnhancedSkillCheck({
                type: SkillCheckType.COMBAT,
                checker,
                opposer: { name: 'Door', attribute: 10 },
                character
            });

            expect(result.skillProgression?.skillUsed?.leveledUp).toBe(false);
        });

        it('skips progression entirely when no character is supplied', () => {
            mockRolls(d100(50), d100(50));
            const checker = createEnhancedCharacterParticipant(makeCharacter(), 'strength', 'melee_weapons');

            const result = performEnhancedSkillCheck({
                type: SkillCheckType.COMBAT,
                checker,
                opposer: { name: 'Door', attribute: 10 }
            });

            expect(result.skillProgression).toBeUndefined();
        });

        it('still gives ties to the opposer', () => {
            mockRolls(d100(50), d100(50));

            const result = performEnhancedSkillCheck({
                type: SkillCheckType.CUSTOM,
                checker: { name: 'A', attribute: 10 },
                opposer: { name: 'B', attribute: 10 }
            });

            expect(result.tie).toBe(true);
            expect(result.success).toBe(false);
        });
    });

    describe('scenario builders', () => {
        it('createSkillBasedDoorBreakCheck opposes athletics against the door', () => {
            const character = makeCharacter({ name: 'Bob' });
            const params = createSkillBasedDoorBreakCheck(character, 15, 5, 2);

            expect(params.checker.name).toBe('Bob');
            expect(params.checker.equipmentBonus).toBe(2);
            expect(params.opposer.attribute).toBe(15);
            expect(params.description).toContain('Bob');
        });

        it('createEnhancedCombatCheck pits attacker melee against defender dodge', () => {
            const attacker = makeCharacter({ name: 'Bob', attributes: { strength: 14 } });
            const defender = makeCharacter({ name: 'Ted', attributes: { dexterity: 12 } });

            const params = createEnhancedCombatCheck(attacker, defender, 3, 2);

            expect(params.type).toBe(SkillCheckType.COMBAT);
            expect(params.checker.attribute).toBe(14);
            expect(params.checker.skillId).toBe('melee_weapons');
            expect(params.checker.equipmentBonus).toBe(3);
            expect(params.opposer.attribute).toBe(12);
            expect(params.opposer.skillId).toBe('dodge');
            expect(params.opposer.equipmentBonus).toBe(2);
            expect(params.description).toBe('Bob attacks Ted');
        });

        it('combat check applies encumbrance to both sides when items are supplied', () => {
            const attacker = makeCharacter({
                name: 'Bob',
                inventoryItems: [{ itemId: 'anvil', quantity: 1 }]
            });
            const defender = makeCharacter({ name: 'Ted' });

            const params = createEnhancedCombatCheck(attacker, defender, 0, 0, [makeItem('anvil', 200)]);

            expect(params.checker.weightPenalty).toBe(-4);
            expect(params.opposer.weightPenalty).toBe(0);
        });
    });
});
