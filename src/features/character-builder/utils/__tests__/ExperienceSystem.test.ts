import {
    EXPERIENCE_SYSTEM,
    calculateTotalExperienceRequired,
    calculateExperienceForNextLevel,
    calculateLevelFromExperience,
    calculateExperienceToNextLevel,
    awardExperience,
    calculateMonsterExperienceReward,
    applyAttributePoints,
    getCharacterProgressionInfo
} from '../ExperienceSystem';
import { calculateHealth } from '../../types/Character';
import { makeCharacter } from '../../../../test/characterFactory';

describe('ExperienceSystem', () => {
    describe('experience curve', () => {
        it('matches the documented triangular progression', () => {
            expect(calculateTotalExperienceRequired(1)).toBe(0);
            expect(calculateTotalExperienceRequired(2)).toBe(1000);
            expect(calculateTotalExperienceRequired(3)).toBe(3000);
            expect(calculateTotalExperienceRequired(4)).toBe(6000);
        });

        it('treats levels at or below 1 as requiring nothing', () => {
            expect(calculateTotalExperienceRequired(0)).toBe(0);
            expect(calculateTotalExperienceRequired(-5)).toBe(0);
        });

        it('agrees with the per-level increment', () => {
            for (let level = 1; level < EXPERIENCE_SYSTEM.MAX_LEVEL; level++) {
                const delta = calculateTotalExperienceRequired(level + 1) - calculateTotalExperienceRequired(level);
                expect(delta).toBe(calculateExperienceForNextLevel(level));
            }
        });

        it('reports no next level at the cap', () => {
            expect(calculateExperienceForNextLevel(EXPERIENCE_SYSTEM.MAX_LEVEL)).toBe(0);
        });
    });

    describe('calculateLevelFromExperience', () => {
        it('maps threshold values to the correct level', () => {
            expect(calculateLevelFromExperience(0)).toBe(1);
            expect(calculateLevelFromExperience(999)).toBe(1);
            expect(calculateLevelFromExperience(1000)).toBe(2);
            expect(calculateLevelFromExperience(2999)).toBe(2);
            expect(calculateLevelFromExperience(3000)).toBe(3);
        });

        it('clamps negative experience to level 1', () => {
            expect(calculateLevelFromExperience(-100)).toBe(1);
        });

        it('never exceeds the level cap', () => {
            expect(calculateLevelFromExperience(Number.MAX_SAFE_INTEGER)).toBe(EXPERIENCE_SYSTEM.MAX_LEVEL);
        });

        it('round-trips against the requirement table', () => {
            for (let level = 1; level <= EXPERIENCE_SYSTEM.MAX_LEVEL; level++) {
                expect(calculateLevelFromExperience(calculateTotalExperienceRequired(level))).toBe(level);
            }
        });
    });

    describe('awardExperience', () => {
        it('accumulates experience without levelling when below the threshold', () => {
            const character = makeCharacter();
            const result = awardExperience(character, 500);

            expect(character.experience).toBe(500);
            expect(result.levelsGained).toBe(0);
            expect(result.newLevel).toBe(1);
            expect(character.availableAttributePoints).toBe(0);
        });

        it('levels up and grants one attribute point per level', () => {
            const character = makeCharacter();
            const result = awardExperience(character, 1000);

            expect(result.oldLevel).toBe(1);
            expect(result.newLevel).toBe(2);
            expect(result.levelsGained).toBe(1);
            expect(result.attributePointsGained).toBe(1);
            expect(character.availableAttributePoints).toBe(1);
        });

        it('handles gaining several levels at once', () => {
            const character = makeCharacter();
            const result = awardExperience(character, 6000); // level 4 threshold

            expect(result.newLevel).toBe(4);
            expect(result.levelsGained).toBe(3);
            expect(result.attributePointsGained).toBe(3);
            expect(character.availableAttributePoints).toBe(3);
        });

        it('accumulates attribute points across separate awards', () => {
            const character = makeCharacter();
            awardExperience(character, 1000);
            awardExperience(character, 2000);

            expect(character.level).toBe(3);
            expect(character.availableAttributePoints).toBe(2);
        });

        it('stops levelling at the cap and reports isMaxLevel', () => {
            const character = makeCharacter();
            const result = awardExperience(character, Number.MAX_SAFE_INTEGER);

            expect(result.newLevel).toBe(EXPERIENCE_SYSTEM.MAX_LEVEL);
            expect(result.isMaxLevel).toBe(true);
        });

        it('grants no further levels once capped', () => {
            const character = makeCharacter();
            awardExperience(character, calculateTotalExperienceRequired(EXPERIENCE_SYSTEM.MAX_LEVEL));
            const pointsAtCap = character.availableAttributePoints;

            const result = awardExperience(character, 1_000_000);

            expect(result.levelsGained).toBe(0);
            expect(character.level).toBe(EXPERIENCE_SYSTEM.MAX_LEVEL);
            expect(character.availableAttributePoints).toBe(pointsAtCap);
        });
    });

    describe('calculateMonsterExperienceReward', () => {
        it('scales by level difference', () => {
            expect(calculateMonsterExperienceReward(5, 10, 100)).toBe(150); // +5 or more
            expect(calculateMonsterExperienceReward(5, 8, 100)).toBe(125);  // +3
            expect(calculateMonsterExperienceReward(5, 6, 100)).toBe(100);  // +1
            expect(calculateMonsterExperienceReward(5, 5, 100)).toBe(75);   // equal
            expect(calculateMonsterExperienceReward(5, 3, 100)).toBe(75);   // -2
            expect(calculateMonsterExperienceReward(5, 1, 100)).toBe(50);   // -4
            expect(calculateMonsterExperienceReward(10, 1, 100)).toBe(25);  // trivial
        });

        it('never rewards more for an easier monster', () => {
            const rewards = [10, 8, 6, 5, 4, 2, 1].map(monsterLevel =>
                calculateMonsterExperienceReward(5, monsterLevel, 100)
            );
            for (let i = 1; i < rewards.length; i++) {
                expect(rewards[i]).toBeLessThanOrEqual(rewards[i - 1]);
            }
        });

        it('returns whole numbers', () => {
            for (let monsterLevel = 1; monsterLevel <= 20; monsterLevel++) {
                expect(Number.isInteger(calculateMonsterExperienceReward(5, monsterLevel, 33))).toBe(true);
            }
        });
    });

    describe('applyAttributePoints', () => {
        const emptyAllocation = {
            strength: 0, dexterity: 0, constitution: 0,
            intuition: 0, knowledge: 0, charisma: 0
        };

        it('spends points and raises the attribute', () => {
            const character = makeCharacter({ availableAttributePoints: 3 });
            const result = applyAttributePoints(character, { ...emptyAllocation, strength: 2 });

            expect(result.success).toBe(true);
            expect(character.attributes.strength).toBe(12);
            expect(character.availableAttributePoints).toBe(1);
        });

        it('refuses to spend more points than are available', () => {
            const character = makeCharacter({ availableAttributePoints: 1 });
            const result = applyAttributePoints(character, { ...emptyAllocation, strength: 5 });

            expect(result.success).toBe(false);
            expect(character.attributes.strength).toBe(10);
            expect(character.availableAttributePoints).toBe(1);
        });

        it('refuses to exceed the attribute cap', () => {
            const character = makeCharacter({
                availableAttributePoints: 10,
                attributes: { strength: EXPERIENCE_SYSTEM.MAX_ATTRIBUTE }
            });
            const result = applyAttributePoints(character, { ...emptyAllocation, strength: 1 });

            expect(result.success).toBe(false);
            expect(character.attributes.strength).toBe(EXPERIENCE_SYSTEM.MAX_ATTRIBUTE);
        });

        // Regression: a negative allocation passed the "enough points" check and then
        // *increased* availableAttributePoints when subtracted, minting free points.
        it('rejects negative allocations instead of minting points', () => {
            const character = makeCharacter({ availableAttributePoints: 2 });
            const result = applyAttributePoints(character, { ...emptyAllocation, strength: -5 });

            expect(result.success).toBe(false);
            expect(result.message).toMatch(/non-negative/);
            expect(character.availableAttributePoints).toBe(2);
            expect(character.attributes.strength).toBe(10);
        });

        it('rejects a negative allocation hidden inside an otherwise valid one', () => {
            const character = makeCharacter({ availableAttributePoints: 2 });
            const result = applyAttributePoints(character, {
                ...emptyAllocation, strength: -3, dexterity: 3
            });

            expect(result.success).toBe(false);
            expect(character.attributes.strength).toBe(10);
            expect(character.attributes.dexterity).toBe(10);
            expect(character.availableAttributePoints).toBe(2);
        });

        it('rejects fractional allocations', () => {
            const character = makeCharacter({ availableAttributePoints: 5 });
            const result = applyAttributePoints(character, { ...emptyAllocation, strength: 1.5 });

            expect(result.success).toBe(false);
            expect(character.attributes.strength).toBe(10);
        });

        it('recalculates max health from the shared formula when constitution rises', () => {
            const character = makeCharacter({ availableAttributePoints: 4 });
            applyAttributePoints(character, { ...emptyAllocation, constitution: 4 });

            expect(character.attributes.constitution).toBe(14);
            expect(character.maxHealth).toBe(calculateHealth(character));
        });

        it('preserves the damage ratio when max health changes', () => {
            const character = makeCharacter({ availableAttributePoints: 4 });
            character.currentHealth = Math.floor(character.maxHealth / 2);

            applyAttributePoints(character, { ...emptyAllocation, constitution: 4 });

            const ratio = character.currentHealth / character.maxHealth;
            expect(ratio).toBeGreaterThan(0.4);
            expect(ratio).toBeLessThan(0.6);
        });

        // Regression: dividing by a zero maxHealth produced NaN current health.
        it('does not produce NaN health when max health starts at zero', () => {
            const character = makeCharacter({ availableAttributePoints: 2 });
            character.maxHealth = 0;
            character.currentHealth = 0;

            applyAttributePoints(character, { ...emptyAllocation, constitution: 2 });

            expect(Number.isNaN(character.currentHealth)).toBe(false);
            expect(Number.isNaN(character.maxHealth)).toBe(false);
            expect(character.currentHealth).toBe(character.maxHealth);
        });

        it('leaves health alone when constitution is untouched', () => {
            const character = makeCharacter({ availableAttributePoints: 2 });
            const before = character.maxHealth;

            applyAttributePoints(character, { ...emptyAllocation, strength: 2 });

            expect(character.maxHealth).toBe(before);
        });
    });

    describe('getCharacterProgressionInfo', () => {
        it('reports progress within the current level', () => {
            const character = makeCharacter({ level: 2, experience: 2000 });
            const info = getCharacterProgressionInfo(character);

            expect(info.currentLevel).toBe(2);
            expect(info.progressInCurrentLevel).toBe(1000); // 2000 - 1000
            expect(info.experienceNeededForCurrentLevel).toBe(2000); // 3000 - 1000
            expect(info.progressPercentage).toBe(50);
            expect(info.isMaxLevel).toBe(false);
        });

        it('reports 100% and no further requirement at the cap', () => {
            const character = makeCharacter({
                level: EXPERIENCE_SYSTEM.MAX_LEVEL,
                experience: calculateTotalExperienceRequired(EXPERIENCE_SYSTEM.MAX_LEVEL)
            });
            const info = getCharacterProgressionInfo(character);

            expect(info.isMaxLevel).toBe(true);
            expect(info.experienceToNext).toBe(0);
        });

        it('agrees with calculateExperienceToNextLevel', () => {
            const character = makeCharacter({ level: 3, experience: 4000 });
            expect(getCharacterProgressionInfo(character).experienceToNext)
                .toBe(calculateExperienceToNextLevel(character));
        });
    });
});
