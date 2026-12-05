/**
 * Cooking, and eating what was cooked.
 *
 * The recipes are in `data/Recipes.ts`; this is what they are worth and what it takes to make
 * one. Everything here is a pure function of the characters passed in — nothing is mutated —
 * so the panel can show a chance, a shortfall or a result without having to undo anything.
 *
 * ## The loop
 *
 * Ingredients are picked up, bought and looted the way food always was. A character with the
 * Crafting tab open picks a recipe; if the **whole party** between them carries one of each
 * ingredient, they can try. A Cooking check decides it. Success takes the ingredients from
 * whoever carries them and puts the dish in the cook's pack. Eaten or drunk, the dish gives its
 * bonus until the next meal or drink replaces it.
 *
 * ## Why a failure costs one ingredient
 *
 * What was asked for says the ingredients go on success and is silent about failure. Costing
 * nothing would make failing free, and failing still teaches (`FAILURE_SHARE`), so the fastest
 * way to a good cook would be pressing Prepare on a recipe too hard to make until the skill
 * came up. Costing everything would make a hard recipe a way to lose a pack of food. One
 * ingredient spoiled is a real price for a bad roll that does not punish trying.
 */

import { Character, CharacterAttributes, Nourishment } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { SKILLS } from '../../character-builder/types/Skills';
import { toolBonusFor } from '../../items/utils/Tools';
import {
    performDifficultyCheck, createEnhancedCharacterParticipant, describeRoll, CHECK_STEP
} from '../../character-builder/utils/SkillCheckSystem';
import { addToInventory, removeFromInventory } from '../../character-builder/utils/EquipmentManager';
import { RECIPES, Recipe, RecipeKind } from '../data/Recipes';
import { describeBonuses } from './Fed';

export const COOKING_SKILL = 'cooking';

/** How long a dish takes at the stove, in milliseconds — the two seconds the panel shows. */
export const PREPARE_MS = 2000;

const BY_NAME = new Map(RECIPES.map(recipe => [recipe.name, recipe]));

/** The recipe that makes this, if anything does. */
export const recipeFor = (name: string): Recipe | undefined => BY_NAME.get(name);

/** How many ingredients go into it — which is all a tier is. */
export const recipeTier = (recipe: Recipe): number => recipe.ingredients.length;

/** A dish or a drink: something a recipe makes, and so something that can be had. */
export const isConsumable = (item: Item): boolean =>
    item.category === 'Food' && BY_NAME.has(item.name);

/** Every other piece of food: something that goes into a recipe. */
export const isIngredient = (item: Item): boolean =>
    item.category === 'Food' && !BY_NAME.has(item.name);

export const recipesUsing = (ingredient: string): Recipe[] =>
    RECIPES.filter(recipe => recipe.ingredients.includes(ingredient));

/**
 * What it gives: as many points as it has ingredients.
 *
 * The first attribute it favours gets the larger half and the second the rest, so a three-
 * ingredient Hearth Bread is +2 Constitution and +1 Strength, and a dish that favours one thing
 * puts everything there. Derived rather than written per recipe so that the rule asked for —
 * *more ingredients, bigger bonus* — cannot be broken by one recipe somebody wrote generously.
 */
export const bonusOf = (recipe: Recipe): Partial<CharacterAttributes> => {
    const tier = recipeTier(recipe);
    const [first, second] = recipe.favours;
    if (!second) return { [first]: tier };

    const most = Math.ceil(tier / 2);
    const rest = tier - most;
    return rest > 0 ? { [first]: most, [second]: rest } : { [first]: most };
};

/**
 * How hard it is to get right: 6 for one ingredient, 3 more for each after.
 *
 * In the small numbers difficulties are written in (13 to tend a wound). An untrained cook with
 * Intuition 3 makes Roasted Nuts nearly every time and a five-ingredient stew about one time in
 * four; ten levels of Cooking make the stew three times in four.
 */
export const cookingDifficulty = (tier: number): number => 3 + 3 * tier;

/** One ingredient somebody in the party is carrying. */
export interface Stock {
    holder: Character;
    item: Item;
    quantity: number;
}

/**
 * Every ingredient the party carries, by name, with who has it.
 *
 * By name because recipes are written by name; two items of the same name would both count,
 * which is the generous reading and the one a player would expect.
 */
export const larderOf = (party: Character[], items: Item[]): Map<string, Stock[]> => {
    const byId = new Map(items.map(item => [item.id, item]));
    const larder = new Map<string, Stock[]>();

    for (const holder of party) {
        for (const entry of holder.inventory?.items ?? []) {
            const item = byId.get(entry.itemId);
            if (!item || !isIngredient(item) || entry.quantity <= 0) continue;
            larder.set(item.name, [...(larder.get(item.name) ?? []), { holder, item, quantity: entry.quantity }]);
        }
    }

    return larder;
};

/** How many of this the party has between them. */
export const countIn = (larder: Map<string, Stock[]>, name: string): number =>
    (larder.get(name) ?? []).reduce((total, stock) => total + stock.quantity, 0);

export const missingFor = (recipe: Recipe, larder: Map<string, Stock[]>): string[] =>
    recipe.ingredients.filter(name => countIn(larder, name) === 0);

export const canPrepare = (recipe: Recipe, larder: Map<string, Stock[]>): boolean =>
    missingFor(recipe, larder).length === 0;

/** The cook's half of the check, built the way every other skill check builds it. */
/*
 * With whatever is on the cook's belt, if it helps — meat hooks (`items/utils/Tools.ts`). Counted
 * as equipment, the way a tool is everywhere else, so the chance shown includes it.
 */
const participantFor = (cook: Character, items: Item[]) =>
    createEnhancedCharacterParticipant(
        cook, SKILLS[COOKING_SKILL].attribute, COOKING_SKILL,
        toolBonusFor(items.find(item => item.id === cook.equipment?.utility), COOKING_SKILL), 0, items);

/**
 * What the cook brings to the roll: Intuition, Cooking, and what their load costs them.
 *
 * Summed here from the same participant the check is rolled with, so the chance the panel
 * shows is the chance the check has.
 */
export const cookingBonus = (cook: Character, items: Item[]): number => {
    const participant = participantFor(cook, items);
    return participant.attribute
        + (participant.skillLevel ?? 0)
        + (participant.equipmentBonus ?? 0)
        + (participant.untrainedPenalty ?? 0)
        + (participant.weightPenalty ?? 0);
};

/** The chance of getting it right, 0 to 1 — the d100 arithmetic of `rollAgainst`, counted. */
export const cookingChance = (cook: Character, recipe: Recipe, items: Item[]): number => {
    const added = Math.round(cookingBonus(cook, items) * CHECK_STEP);
    const needed = Math.round(cookingDifficulty(recipeTier(recipe)) * CHECK_STEP);
    const lowest = Math.max(1, needed - added);
    return Math.max(0, Math.min(100, 101 - lowest)) / 100;
};

export interface Preparation {
    /** Whether it was tried at all. A missing ingredient refuses before any dice. */
    ok: boolean;
    succeeded: boolean;
    /** Everybody whose record changed, the cook **last** — see the panel for why. */
    changed: Character[];
    entry: string;
    /** What was made, on success. */
    made?: Item;
    /** The ingredient a failure cost, by name. */
    spoiled?: string;
    /** "Cooking rises to 4", when it did. */
    progress: string[];
}

/** A copy whose skills can be written without writing the original's. */
const withOwnSkills = (character: Character): Character => ({
    ...character,
    skills: Object.fromEntries(
        Object.entries(character.skills ?? {}).map(([id, skill]) => [id, { ...skill }]))
});

/**
 * Try to make it.
 *
 * Ingredients are taken from the cook first and then from whoever else has them, so a cook
 * carrying their own flour uses their own flour. The dish goes to the cook.
 */
export const prepare = (options: {
    cook: Character;
    party: Character[];
    recipe: Recipe;
    items: Item[];
    roll?: () => number;
}): Preparation => {
    const { recipe, items, roll = Math.random } = options;

    /* The cook as passed is the freshest copy of them; the party list may be a render behind. */
    const everyone = options.party.some(member => member.id === options.cook.id)
        ? options.party.map(member => (member.id === options.cook.id ? options.cook : member))
        : [options.cook, ...options.party];

    const larder = larderOf(everyone, items);
    const missing = missingFor(recipe, larder);
    if (missing.length > 0) {
        return {
            ok: false, succeeded: false, changed: [], progress: [],
            entry: `Nobody is carrying ${missing.join(', ')}.`
        };
    }

    const made = items.find(item => item.name === recipe.name && item.category === 'Food');
    if (!made) {
        return {
            ok: false, succeeded: false, changed: [], progress: [],
            entry: `There is nothing called ${recipe.name} to make.`
        };
    }

    const cook = withOwnSkills(options.cook);
    const check = performDifficultyCheck({
        checker: participantFor(cook, items),
        difficulty: cookingDifficulty(recipeTier(recipe)),
        description: `Cooking ${recipe.name}`,
        character: cook,
        rollFn: roll
    });

    const working = new Map(everyone.map(member => [member.id, member]));
    working.set(cook.id, cook);

    const takeOne = (name: string): void => {
        const stocks = larder.get(name) ?? [];
        const stock = stocks.find(one => one.holder.id === cook.id) ?? stocks[0];
        const holder = stock && working.get(stock.holder.id);
        if (!stock || !holder) return;
        working.set(holder.id, removeFromInventory(holder, stock.item.id, 1));
    };

    let spoiled: string | undefined;
    if (check.success) {
        recipe.ingredients.forEach(takeOne);
        working.set(cook.id, addToInventory(working.get(cook.id) ?? cook, made.id, 1));
    } else {
        spoiled = recipe.ingredients[Math.min(
            recipe.ingredients.length - 1, Math.floor(roll() * recipe.ingredients.length))];
        takeOne(spoiled);
    }

    const changed = everyone
        .filter(member => member.id !== cook.id && working.get(member.id) !== member)
        .map(member => working.get(member.id) as Character);
    changed.push(working.get(cook.id) as Character);

    const arithmetic = describeRoll(check.rolled);
    return {
        ok: true,
        succeeded: check.success,
        changed,
        made: check.success ? made : undefined,
        spoiled,
        /* Only a level gained is worth a line — see `gathering/utils/Harvest.ts`. */
        progress: check.skillProgression?.skillUsed?.leveledUp
            ? check.skillProgression.progressionMessages ?? []
            : [],
        entry: check.success
            ? `${cook.name} makes the ${recipe.name} (${arithmetic}).`
            : `It goes wrong, and the ${spoiled} is spoiled (${arithmetic}). The rest is kept.`
    };
};

const VERB: Record<RecipeKind, { does: string; done: string }> = {
    meal: { does: 'eats', done: 'Eaten' },
    drink: { does: 'drinks', done: 'Drunk' }
};

/** What eating or drinking it would do, before it is done. */
export const nourishmentFrom = (recipe: Recipe): Nourishment => ({
    name: recipe.name,
    tier: recipeTier(recipe),
    bonuses: bonusOf(recipe)
});

export const refusalToEat = (character: Character, item: Item): string | null => {
    if (!isConsumable(item)) return `${item.name} is an ingredient — it goes into a recipe.`;
    const carried = character.inventory?.items.find(entry => entry.itemId === item.id)?.quantity ?? 0;
    return carried > 0 ? null : `${character.name} has no ${item.name}.`;
};

/**
 * Eat it, or drink it. One meal and one drink at a time: this replaces whichever of the two it
 * is, and leaves the other alone.
 */
export const consume = (character: Character, item: Item): { character: Character; entry: string } | null => {
    const recipe = recipeFor(item.name);
    if (!recipe || refusalToEat(character, item)) return null;

    const before = character.fed?.[recipe.kind];
    const now = nourishmentFrom(recipe);
    const after = removeFromInventory(character, item.id, 1);

    return {
        character: { ...after, fed: { ...after.fed, [recipe.kind]: now } },
        entry: `${character.name} ${VERB[recipe.kind].does} the ${item.name}: `
            + `${describeBonuses(now.bonuses)} until the next ${recipe.kind}`
            + (before ? `, in place of the ${before.name}.` : '.')
    };
};

/**
 * Food, in words, for the line under the pack.
 *
 * `null` for anything that is not food, so it can sit beside `describeMagic` as the extra
 * sentence `describeItem` asks for.
 */
export const describeFood = (item: Item): string | null => {
    if (item.category !== 'Food') return null;

    const recipe = recipeFor(item.name);
    if (recipe) {
        return `A ${recipe.kind}, Tier ${recipeTier(recipe)}. ${VERB[recipe.kind].done}, it gives `
            + `${describeBonuses(bonusOf(recipe))} until the next ${recipe.kind}.`;
    }

    const uses = recipesUsing(item.name).map(one => one.name);
    if (uses.length === 0) return 'An ingredient.';
    const shown = uses.slice(0, 4).join(', ');
    return `An ingredient — not eaten as it is. Goes into ${shown}`
        + (uses.length > 4 ? ` and ${uses.length - 4} more.` : '.');
};
