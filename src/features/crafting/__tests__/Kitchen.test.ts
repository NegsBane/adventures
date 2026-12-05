/**
 * The kitchen — recipes, cooking and eating.
 *
 * The first block checks the recipe book against the real catalogue, because the book is
 * matched on names: a renamed item would otherwise turn a dish into an ingredient, or leave an
 * ingredient nothing uses, without anything failing.
 */

import { RECIPES } from '../data/Recipes';
import {
    bonusOf, recipeTier, isConsumable, isIngredient, prepare, consume, cookingChance,
    cookingDifficulty, describeFood, larderOf, refusalToEat, recipeFor, COOKING_SKILL
} from '../utils/Kitchen';
import { fedAttributeBonus, describeBonuses } from '../utils/Fed';
import { createCharacterParticipant } from '../../character-builder/utils/SkillCheckSystem';
import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { makeCharacter } from '../../../test/characterFactory';

const food = ALL_ITEMS.filter(item => item.category === 'Food');
const named = (name: string): Item => {
    const item = food.find(one => one.name === name);
    if (!item) throw new Error(`No food called ${name}`);
    return item;
};

const carrying = (...names: Array<[string, number]>) =>
    names.map(([name, quantity]) => ({ itemId: named(name).id, quantity }));

afterEach(() => jest.restoreAllMocks());

describe('the recipe book', () => {
    it('makes only things the catalogue has, as food', () => {
        const missing = RECIPES.map(recipe => recipe.name).filter(name => !food.some(item => item.name === name));
        expect(missing).toEqual([]);
    });

    it('asks only for ingredients the catalogue has, and never for a dish', () => {
        const asked = [...new Set(RECIPES.flatMap(recipe => recipe.ingredients))];
        expect(asked.filter(name => !food.some(item => item.name === name))).toEqual([]);
        expect(asked.filter(name => recipeFor(name))).toEqual([]);
    });

    /** Asked for in so many words: no ingredient is left with nothing to go into. */
    it('uses every ingredient in at least one recipe', () => {
        const used = new Set(RECIPES.flatMap(recipe => recipe.ingredients));
        const idle = food.filter(item => isIngredient(item) && !used.has(item.name)).map(item => item.name);
        expect(idle).toEqual([]);
    });

    it('splits all food into ingredients and consumables, and nothing else', () => {
        food.forEach(item => expect(isConsumable(item)).not.toBe(isIngredient(item)));
        expect(ALL_ITEMS.filter(item => item.category !== 'Food').some(item =>
            isConsumable(item) || isIngredient(item))).toBe(false);
    });

    it('names each recipe once, with one of each ingredient, and both meals and drinks', () => {
        const names = RECIPES.map(recipe => recipe.name);
        expect(new Set(names).size).toBe(names.length);
        RECIPES.forEach(recipe => expect(new Set(recipe.ingredients).size).toBe(recipe.ingredients.length));
        expect(RECIPES.some(recipe => recipe.kind === 'meal')).toBe(true);
        expect(RECIPES.some(recipe => recipe.kind === 'drink')).toBe(true);
    });

    it('has recipes of one ingredient, which are Tier 1', () => {
        const nuts = recipeFor('Roasted Nuts');
        expect(nuts && recipeTier(nuts)).toBe(1);
    });
});

describe('what a dish gives', () => {
    /** The more that goes in, the more it gives — one point per ingredient, always. */
    it('gives as many points as it has ingredients', () => {
        RECIPES.forEach(recipe => {
            const total = Object.values(bonusOf(recipe)).reduce((sum, by) => sum + (by ?? 0), 0);
            expect(total).toBe(recipeTier(recipe));
        });
    });

    it('puts the larger half on what it favours first', () => {
        const bread = recipeFor('Hearth Bread');
        expect(bread && bonusOf(bread)).toEqual({ constitution: 2, strength: 1 });
        const stew = recipeFor('Root Vegetable Stew');
        expect(stew && bonusOf(stew)).toEqual({ constitution: 3, knowledge: 2 });
    });

    it('is harder to make the more goes into it', () => {
        expect(cookingDifficulty(1)).toBeLessThan(cookingDifficulty(3));
        expect(cookingDifficulty(3)).toBeLessThan(cookingDifficulty(5));
    });
});

describe('cooking', () => {
    const bread = recipeFor('Hearth Bread')!;

    /** Ingredients from anybody in the party, the cook's own first; the dish to the cook. */
    it('uses ingredients from the whole party and gives the dish to the cook', () => {
        const cook = makeCharacter({ id: 'cook', name: 'Wren', inventoryItems: carrying(['Wheat Flour', 1], ['Salt', 2]) });
        const friend = makeCharacter({ id: 'friend', name: 'Bram', inventoryItems: carrying(['Fresh Water', 1], ['Salt', 1]) });

        const result = prepare({ cook, party: [cook, friend], recipe: bread, items: ALL_ITEMS, roll: () => 0.99 });

        expect(result.ok).toBe(true);
        expect(result.succeeded).toBe(true);
        expect(result.changed.map(one => one.id)).toEqual(['friend', 'cook']);

        const [bramAfter, wrenAfter] = result.changed;
        expect(wrenAfter.inventory.items).toEqual(expect.arrayContaining([
            { itemId: named('Salt').id, quantity: 1 },
            { itemId: named('Hearth Bread').id, quantity: 1 }
        ]));
        expect(wrenAfter.inventory.items.some(entry => entry.itemId === named('Wheat Flour').id)).toBe(false);
        /* Bram's salt is untouched — Wren had her own. */
        expect(bramAfter.inventory.items).toEqual([{ itemId: named('Salt').id, quantity: 1 }]);

        /* Nothing passed in was changed. */
        expect(cook.inventory.items).toHaveLength(2);
        expect(friend.inventory.items).toHaveLength(2);
    });

    it('spoils one ingredient on a failure and keeps the rest', () => {
        const cook = makeCharacter({
            id: 'cook', inventoryItems: carrying(['Wheat Flour', 1], ['Fresh Water', 1], ['Salt', 1])
        });

        /* The die is 1; the same roll then picks the first ingredient to spoil. */
        const result = prepare({ cook, party: [cook], recipe: bread, items: ALL_ITEMS, roll: () => 0 });

        expect(result.ok).toBe(true);
        expect(result.succeeded).toBe(false);
        expect(result.spoiled).toBe('Wheat Flour');
        expect(result.entry).toContain('Wheat Flour is spoiled');
        const after = result.changed[0];
        expect(after.inventory.items.map(entry => entry.itemId).sort())
            .toEqual([named('Fresh Water').id, named('Salt').id].sort());
    });

    it('refuses before any dice when something is missing', () => {
        const cook = makeCharacter({ inventoryItems: carrying(['Wheat Flour', 1]) });
        const result = prepare({ cook, party: [cook], recipe: bread, items: ALL_ITEMS, roll: () => 0.99 });
        expect(result.ok).toBe(false);
        expect(result.changed).toEqual([]);
        expect(result.entry).toContain('Fresh Water');
        expect(result.entry).toContain('Salt');
    });

    /** Cooking rises by cooking — on the cook's copy, not the record passed in. */
    it('trains Cooking', () => {
        const cook = makeCharacter({ inventoryItems: carrying(['Nuts', 1]) });
        jest.spyOn(Math, 'random').mockReturnValue(0);

        const result = prepare({
            cook, party: [cook], recipe: recipeFor('Roasted Nuts')!, items: ALL_ITEMS, roll: () => 0.99
        });

        expect(result.changed[0].skills[COOKING_SKILL]?.level).toBe(1);
        expect(cook.skills[COOKING_SKILL]).toBeUndefined();
        expect(result.progress.join(' ')).toMatch(/Cooking/);
    });

    it('is likelier for a better cook and for a simpler dish', () => {
        const novice = makeCharacter({ attributes: { intuition: 2 } });
        const veteran = makeCharacter({ attributes: { intuition: 2 } });
        veteran.skills[COOKING_SKILL] = { level: 10, bonus: 0, experience: 0 };
        const stew = recipeFor('Hunter\'s Stew')!;
        const nuts = recipeFor('Roasted Nuts')!;

        expect(cookingChance(veteran, stew, ALL_ITEMS)).toBeGreaterThan(cookingChance(novice, stew, ALL_ITEMS));
        expect(cookingChance(novice, nuts, ALL_ITEMS)).toBeGreaterThan(cookingChance(novice, stew, ALL_ITEMS));
    });

    it('counts only ingredients in the larder', () => {
        const cook = makeCharacter({ inventoryItems: carrying(['Wheat Flour', 2], ['Hearth Bread', 1]) });
        const larder = larderOf([cook], ALL_ITEMS);
        expect([...larder.keys()]).toEqual(['Wheat Flour']);
    });
});

describe('eating and drinking', () => {
    it('gives the bonus and uses one up', () => {
        const bread = named('Hearth Bread');
        const wren = makeCharacter({ name: 'Wren', inventoryItems: [{ itemId: bread.id, quantity: 2 }] });

        const result = consume(wren, bread)!;

        expect(result.character.fed?.meal).toEqual({
            name: 'Hearth Bread', tier: 3, bonuses: { constitution: 2, strength: 1 }
        });
        expect(result.character.inventory.items).toEqual([{ itemId: bread.id, quantity: 1 }]);
        expect(result.entry).toBe('Wren eats the Hearth Bread: +2 Constitution, +1 Strength until the next meal.');
    });

    /** One meal and one drink: a meal replaces a meal and leaves the drink alone. */
    it('replaces only the same kind', () => {
        const bread = named('Hearth Bread');
        const nuts = named('Roasted Nuts');
        const ale = named('Ale');
        let wren = makeCharacter({
            inventoryItems: [{ itemId: bread.id, quantity: 1 }, { itemId: nuts.id, quantity: 1 }, { itemId: ale.id, quantity: 1 }]
        });

        wren = consume(wren, bread)!.character;
        wren = consume(wren, ale)!.character;
        const last = consume(wren, nuts)!;

        expect(last.character.fed?.meal?.name).toBe('Roasted Nuts');
        expect(last.character.fed?.drink?.name).toBe('Ale');
        expect(last.entry).toContain('in place of the Hearth Bread');
        expect(fedAttributeBonus(last.character, 'constitution')).toBe(1);
        expect(fedAttributeBonus(last.character, 'strength')).toBe(2);
    });

    it('will not eat an ingredient, or what is not carried', () => {
        const wren = makeCharacter({ inventoryItems: carrying(['Onions', 1]) });
        expect(refusalToEat(wren, named('Onions'))).toMatch(/ingredient/);
        expect(consume(wren, named('Onions'))).toBeNull();
        expect(refusalToEat(wren, named('Hearth Bread'))).toMatch(/has no/);
    });

    /** Where it counts: in a skill check, beside injuries and conditions. */
    it('raises the attribute a check is made with', () => {
        const wren = makeCharacter({ attributes: { strength: 3 } });
        wren.fed = { meal: { name: 'Bacon Strips', tier: 2, bonuses: { strength: 2 } } };
        expect(createCharacterParticipant(wren, 'strength').attribute).toBe(5);
    });
});

describe('food, in words', () => {
    it('says what a dish gives and what an ingredient goes into', () => {
        expect(describeFood(named('Ale'))).toBe('A drink, Tier 3. Drunk, it gives +2 Strength, +1 Charisma until the next drink.');
        expect(describeFood(named('Garlic'))).toMatch(/^An ingredient — not eaten as it is\. Goes into .+ and \d+ more\.$/);
        expect(describeFood({ id: 'x', name: 'Rope', weight: 1, category: 'Survival Gear' })).toBeNull();
    });

    it('lists bonuses largest first', () => {
        expect(describeBonuses({ strength: 1, constitution: 3 })).toBe('+3 Constitution, +1 Strength');
    });
});
