/**
 * WeightSystem is retained deliberately (ADR-001 in docs/Development-Plan.md), overriding
 * the original vision's "avoid weight limits". The binding constraint from that decision is
 * that encumbrance must never *prevent* an action, only modify its odds — so that behaviour
 * is asserted here explicitly rather than left implicit.
 */

import {
    WEIGHT_SYSTEM,
    WeightLoadCategory,
    calculateWeightLoad,
    getWeightSkillPenalty,
    getWeightLoadDisplay,
    canCarryAdditionalWeight,
    getWeightRecommendations
} from '../WeightSystem';
import { calculateCarryingCapacity } from '../../types/Character';
import { makeCharacter, makeItem } from '../../../../test/characterFactory';

// strength 2 -> capacity 80 + 2*5 = 90 lbs (BASE_CARRYING_CAPACITY is 80)
const CAPACITY = 90;

const characterCarrying = (totalWeight: number) => {
    const character = makeCharacter({
        attributes: { strength: 2 },
        inventoryItems: totalWeight > 0 ? [{ itemId: 'load', quantity: 1 }] : []
    });
    return { character, items: [makeItem('load', totalWeight)] };
};

describe('WeightSystem', () => {
    it('derives capacity from strength', () => {
        expect(calculateCarryingCapacity(makeCharacter({ attributes: { strength: 2 } }))).toBe(CAPACITY);
    });

    describe('load categories', () => {
        it('classifies an empty load as light with no penalty', () => {
            const { character, items } = characterCarrying(0);
            const load = calculateWeightLoad(character, items);

            expect(load.category).toBe(WeightLoadCategory.LIGHT);
            expect(load.skillPenalty).toBe(0);
            expect(load.isOverloaded).toBe(false);
        });

        it('treats exactly the light threshold as light (boundary)', () => {
            const { character, items } = characterCarrying(CAPACITY * WEIGHT_SYSTEM.LIGHT_LOAD_THRESHOLD);
            expect(calculateWeightLoad(character, items).category).toBe(WeightLoadCategory.LIGHT);
        });

        it('classifies just above the light threshold as heavy', () => {
            const { character, items } = characterCarrying(CAPACITY * WEIGHT_SYSTEM.LIGHT_LOAD_THRESHOLD + 0.1);
            const load = calculateWeightLoad(character, items);

            expect(load.category).toBe(WeightLoadCategory.HEAVY);
            expect(load.skillPenalty).toBe(WEIGHT_SYSTEM.HEAVY_LOAD_PENALTY);
        });

        it('treats exactly full capacity as heavy, not overburdened (boundary)', () => {
            const { character, items } = characterCarrying(CAPACITY);
            const load = calculateWeightLoad(character, items);

            expect(load.category).toBe(WeightLoadCategory.HEAVY);
            expect(load.isOverloaded).toBe(false);
        });

        it('classifies above capacity as overburdened', () => {
            const { character, items } = characterCarrying(CAPACITY + 1);
            const load = calculateWeightLoad(character, items);

            expect(load.category).toBe(WeightLoadCategory.OVERBURDENED);
            expect(load.skillPenalty).toBe(WEIGHT_SYSTEM.OVERBURDENED_PENALTY);
            expect(load.isOverloaded).toBe(true);
        });

        it('penalties worsen monotonically with load', () => {
            const penalties = [0, 50, 80, 200].map(weight => {
                const { character, items } = characterCarrying(weight);
                return calculateWeightLoad(character, items).skillPenalty;
            });
            for (let i = 1; i < penalties.length; i++) {
                expect(penalties[i]).toBeLessThanOrEqual(penalties[i - 1]);
            }
        });
    });

    describe('weight accounting', () => {
        it('counts quantity for stacked inventory items', () => {
            const character = makeCharacter({ inventoryItems: [{ itemId: 'rock', quantity: 5 }] });
            const load = calculateWeightLoad(character, [makeItem('rock', 4)]);
            expect(load.currentWeight).toBe(20);
        });

        it('counts equipped items as well as inventory', () => {
            const character = makeCharacter({
                inventoryItems: [{ itemId: 'rope', quantity: 1 }],
                equipment: { main_hand: 'sword' }
            });
            const load = calculateWeightLoad(character, [makeItem('rope', 10), makeItem('sword', 8)]);
            expect(load.currentWeight).toBe(18);
        });

        it('ignores references to items missing from the catalog', () => {
            const character = makeCharacter({ inventoryItems: [{ itemId: 'ghost', quantity: 3 }] });
            expect(calculateWeightLoad(character, []).currentWeight).toBe(0);
        });

        it('avoids dividing by zero when capacity is zero', () => {
            const character = makeCharacter({ attributes: { strength: -16 } }); // 80 + (-80) = 0
            const load = calculateWeightLoad(character, []);

            expect(load.maxCapacity).toBe(0);
            expect(Number.isNaN(load.weightPercentage)).toBe(false);
            expect(load.weightPercentage).toBe(0);
        });
    });

    describe('ADR-001: penalties must never block', () => {
        it('always allows carrying more, however overloaded', () => {
            const { character, items } = characterCarrying(CAPACITY * 10);
            const result = canCarryAdditionalWeight(character, items, 500);

            expect(result.canCarry).toBe(true);
            expect(result.newCategory).toBe(WeightLoadCategory.OVERBURDENED);
        });

        it('previews the category a pickup would cause', () => {
            const { character, items } = characterCarrying(10);
            expect(canCarryAdditionalWeight(character, items, 5).newCategory).toBe(WeightLoadCategory.LIGHT);
            expect(canCarryAdditionalWeight(character, items, 60).newCategory).toBe(WeightLoadCategory.HEAVY);
            expect(canCarryAdditionalWeight(character, items, 200).newCategory).toBe(WeightLoadCategory.OVERBURDENED);
        });

        it('preview agrees with the resulting real load', () => {
            const { character, items } = characterCarrying(50);
            const preview = canCarryAdditionalWeight(character, items, 30);

            const heavier = makeCharacter({
                attributes: { strength: 2 },
                inventoryItems: [{ itemId: 'load', quantity: 1 }]
            });
            const actual = calculateWeightLoad(heavier, [makeItem('load', 80)]);

            expect(preview.newCategory).toBe(actual.category);
            expect(preview.newPenalty).toBe(actual.skillPenalty);
        });
    });

    describe('getWeightSkillPenalty', () => {
        it('matches the penalty on the full load info', () => {
            const { character, items } = characterCarrying(CAPACITY + 5);
            expect(getWeightSkillPenalty(character, items))
                .toBe(calculateWeightLoad(character, items).skillPenalty);
        });
    });

    describe('getWeightLoadDisplay', () => {
        it('provides distinct display data per category', () => {
            const categories = [
                WeightLoadCategory.LIGHT,
                WeightLoadCategory.HEAVY,
                WeightLoadCategory.OVERBURDENED
            ];
            const classes = categories.map(c => getWeightLoadDisplay(c).cssClass);

            expect(new Set(classes).size).toBe(3);
            categories.forEach(c => {
                const display = getWeightLoadDisplay(c);
                expect(display.icon).toBeTruthy();
                expect(display.text).toBeTruthy();
            });
        });
    });

    describe('getWeightRecommendations', () => {
        it('reports optimal when lightly loaded', () => {
            const { character, items } = characterCarrying(10);
            const rec = getWeightRecommendations(character, items);

            expect(rec.weightToReduce).toBe(0);
            expect(rec.suggestedReduction).toMatch(/optimal/i);
        });

        it('reports how much to drop to clear heavy load', () => {
            const { character, items } = characterCarrying(80); // over 63 (70% of 90), under 90
            const rec = getWeightRecommendations(character, items);

            expect(rec.lightLoadLimit).toBe(Math.floor(CAPACITY * WEIGHT_SYSTEM.LIGHT_LOAD_THRESHOLD));
            expect(rec.weightToReduce).toBe(80 - rec.lightLoadLimit);
            expect(rec.suggestedReduction).toMatch(/heavy load/i);
        });

        it('reports how much to drop to clear overburdened', () => {
            const { character, items } = characterCarrying(120);
            const rec = getWeightRecommendations(character, items);

            expect(rec.weightToReduce).toBe(120 - CAPACITY);
            expect(rec.suggestedReduction).toMatch(/overburdened/i);
        });

        it('dropping the recommended weight actually clears the penalty', () => {
            const { character, items } = characterCarrying(80);
            const rec = getWeightRecommendations(character, items);

            const lightened = makeCharacter({
                attributes: { strength: 2 },
                inventoryItems: [{ itemId: 'load', quantity: 1 }]
            });
            const after = calculateWeightLoad(lightened, [makeItem('load', 80 - rec.weightToReduce)]);

            expect(after.category).toBe(WeightLoadCategory.LIGHT);
            expect(after.skillPenalty).toBe(0);
        });
    });
});
