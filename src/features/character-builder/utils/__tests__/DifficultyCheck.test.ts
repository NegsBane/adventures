/**
 * One check for everything that does not roll back: a d100 plus five a point of bonus, against
 * five a point of difficulty. And skills that grow more from what works than from what fails.
 */

import {
    rollAgainst, describeRoll, performDifficultyCheck, CHECK_STEP
} from '../SkillCheckSystem';
import { processSkillUsage, FAILURE_SHARE } from '../SkillProgression';
import { calculateLevelUpChance } from '../../types/Skills';
import { makeCharacter } from '../../../../test/characterFactory';

/** A die that lands on exactly this face. */
const face = (n: number) => () => (n - 0.5) / 100;

/** How many of the hundred faces pass. */
const odds = (bonus: number, difficulty: number) =>
    Array.from({ length: 100 }, (_, at) => rollAgainst(bonus, difficulty, face(at + 1)))
        .filter(result => result.passed).length;

describe('rollAgainst', () => {
    it('adds five a point and needs five a point', () => {
        const result = rollAgainst(3, 13, face(50));
        expect(result).toMatchObject({ roll: 50, added: 15, total: 65, needed: 65, passed: true });
    });

    it('lets the difficulty matter: each point of it is five percent', () => {
        expect(odds(3, 13) - odds(3, 14)).toBe(CHECK_STEP);
        expect(odds(3, 13)).toBe(51);
        /* The map check this replaced was a coin flip at 13 and at 18 alike. */
        expect(odds(3, 18)).toBe(26);
    });

    it('stays within a few percent of the d20 it replaced', () => {
        [[3, 13], [5, 12], [0, 11], [8, 18]].forEach(([bonus, difficulty]) => {
            const d20 = Math.max(0, Math.min(20, 21 - difficulty + bonus)) * 5;
            expect(Math.abs(odds(bonus, difficulty) - d20)).toBeLessThanOrEqual(4);
        });
    });

    it('says the die and the bonus apart', () => {
        expect(describeRoll(rollAgainst(3, 13, face(47)))).toBe('47 + 15 = 62 against 65');
        expect(describeRoll(rollAgainst(-2, 13, face(80)))).toBe('80 − 10 = 70 against 65');
    });
});

describe('performDifficultyCheck', () => {
    it('reads the attribute and the skill, and reports on the d100', () => {
        const check = performDifficultyCheck({
            checker: { name: 'Brannoc', attribute: 2, skillLevel: 4 },
            difficulty: 13,
            rollFn: face(40)
        });
        expect(check.checker.total).toBe(40 + 6 * CHECK_STEP);
        expect(check.opposer.total).toBe(65);
        expect(check.success).toBe(true);
    });
});

describe('skills grow from trying', () => {
    afterEach(() => jest.restoreAllMocks());

    it('grows at the usual chance from a try that worked', () => {
        jest.spyOn(Math, 'random').mockReturnValue(0.3);
        const who = makeCharacter({ name: 'Brannoc' });
        const result = processSkillUsage(who, 'medicine', { succeeded: true });
        expect(result.chanceToLevelUp).toBe(calculateLevelUpChance(0));
        expect(result.leveledUp).toBe(true);
    });

    it('grows at a quarter of it from one that failed', () => {
        jest.spyOn(Math, 'random').mockReturnValue(0.3);
        const who = makeCharacter({ name: 'Brannoc' });
        const result = processSkillUsage(who, 'medicine', { succeeded: false });
        expect(result.chanceToLevelUp).toBe(calculateLevelUpChance(0) * FAILURE_SHARE);
        expect(result.leveledUp).toBe(false);
    });
});
