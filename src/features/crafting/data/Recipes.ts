/**
 * Every dish and drink a character can prepare.
 *
 * ## Food is two things now
 *
 * For as long as the game has had food, all of it was the same thing: something to carry and
 * sell. A raw onion and a pot of Hunter's Stew did exactly as much. This table splits them:
 *
 * - A **consumable** is anything a recipe here makes. It is eaten or drunk, and gives a bonus
 *   that lasts until the next one of its kind.
 * - An **ingredient** is every other piece of food. It cannot be eaten as it is; it goes into a
 *   recipe.
 *
 * Nothing on the item records says which is which. The table is the whole of the rule, so an
 * item is a consumable because it is named here and an ingredient because it is not. Matched on
 * **names**, the way tools and lights already are (`items/utils/Tools.ts`,
 * `game-map/utils/Light.ts`), so the catalogue can be edited without touching this file — and a
 * renamed item shows up at once in the test that checks every name here is a real item.
 *
 * ## The tier is the number of ingredients
 *
 * A recipe of one ingredient (Roasted Nuts) is Tier 1, two is Tier 2, and so on to the five-
 * ingredient stews. The tier sets the bonus (`bonusOf` in `utils/Kitchen.ts`) and how hard the
 * dish is to get right (`cookingDifficulty`), so neither is written per recipe: what a recipe
 * says is what goes in it and **what it is good for** — the one or two attributes its points go
 * to.
 *
 * One of each ingredient, always. A recipe asking for three onions would make the tier mean
 * something other than "how many things went in", and the tier is the number the player is
 * shown.
 *
 * ## Every ingredient is used
 *
 * Asked for in so many words, and checked by a test rather than by care: an ingredient no
 * recipe uses would be the sell-only item this split exists to get rid of.
 */

import { Attribute } from '../../items/types/Item';

export type RecipeKind = 'meal' | 'drink';

export interface Recipe {
    /** The item it makes, by name. */
    name: string;
    kind: RecipeKind;
    /** What goes in, by item name, one of each. Their count is the tier. */
    ingredients: string[];
    /**
     * What it is good for. The first is where most of the bonus goes, the second gets the
     * rest. One attribute for a simple thing; never more than two, so that a dish reads as
     * *good for* something rather than as a little of everything.
     */
    favours: [Attribute] | [Attribute, Attribute];
}

const meal = (name: string, ingredients: string[], ...favours: Recipe['favours']): Recipe =>
    ({ name, kind: 'meal', ingredients, favours });

const drink = (name: string, ingredients: string[], ...favours: Recipe['favours']): Recipe =>
    ({ name, kind: 'drink', ingredients, favours });

/*
 * The favours follow a loose kitchen logic, so a player can guess them before reading:
 * bread and stew are **constitution**, meat is **strength**, fowl and fruit are **dexterity**,
 * fish is **intuition**, greens and teas are **knowledge**, and sweets and drink are
 * **charisma**. A dish of two kinds of thing favours both.
 */
export const RECIPES: Recipe[] = [
    // === BREAD ===
    meal('Flatbread', ['Wheat Flour', 'Fresh Water'], 'constitution'),
    meal('Trenchers', ['Wheat Flour', 'Rye Flour'], 'constitution', 'strength'),
    meal('Oatcakes', ['Oats', 'Lard'], 'constitution', 'dexterity'),
    meal('Hearth Bread', ['Wheat Flour', 'Fresh Water', 'Salt'], 'constitution', 'strength'),
    meal('Rye Bread', ['Rye Flour', 'Fresh Water', 'Salt'], 'constitution', 'knowledge'),
    meal('Barley Bread', ['Pearl Barley', 'Wheat Flour', 'Fresh Water'], 'constitution', 'strength'),
    meal('Black Bread', ['Rye Flour', 'Buckwheat', 'Fresh Water'], 'constitution', 'intuition'),
    meal('Peasant Bread', ['Pearl Barley', 'Rye Flour', 'Fresh Water', 'Salt'], 'constitution', 'strength'),
    meal('Seeded Loaves', ['Wheat Flour', 'Rye Flour', 'Oats', 'Fresh Water'], 'constitution', 'knowledge'),
    meal('Honey-glazed Buns', ['Wheat Flour', 'Honey', 'Churned Butter', 'Farm-fresh Eggs'], 'charisma', 'constitution'),

    // === GRAINS AND DUMPLINGS ===
    meal('Millet Mash', ['Millet', 'Churned Butter'], 'constitution'),
    meal('Wheat Mash', ['Wheat Flour', 'Milk'], 'constitution'),
    meal('Barley Porridge', ['Pearl Barley', 'Milk'], 'constitution', 'knowledge'),
    meal('Oat Porridge', ['Oats', 'Milk', 'Honey'], 'constitution', 'intuition'),
    meal('Spelt Cakes', ['Spelt', 'Farm-fresh Eggs', 'Honey'], 'constitution', 'dexterity'),
    meal('Egg Noodles', ['Wheat Flour', 'Farm-fresh Eggs', 'Salt'], 'constitution', 'strength'),
    meal('Buckwheat Stew', ['Buckwheat', 'Onions', 'Mushrooms'], 'constitution', 'intuition'),
    meal('Rice Pudding', ['Rice', 'Milk', 'Honey'], 'charisma', 'constitution'),
    meal('Herb Dumplings', ['Wheat Flour', 'Herbal Mixes', 'Churned Butter'], 'constitution', 'knowledge'),
    meal('Potato Dumplings', ['Potatoes', 'Wheat Flour', 'Farm-fresh Eggs'], 'constitution', 'strength'),
    meal('Root Dumplings', ['Wheat Flour', 'Turnips', 'Parsnips', 'Lard'], 'constitution', 'strength'),
    meal('Spaetzle', ['Wheat Flour', 'Farm-fresh Eggs', 'Milk', 'Churned Butter'], 'constitution', 'strength'),

    // === MEAT ===
    meal('Bacon Strips', ['Pork Belly', 'Salt'], 'strength'),
    meal('Roast Chicken', ['Chicken', 'Herbal Mixes', 'Salt'], 'strength', 'dexterity'),
    meal('Smoked Ham', ['Pork Belly', 'Salt', 'Honey'], 'strength', 'constitution'),
    meal('Roast Lamb', ['Mutton', 'Garlic', 'Herbal Mixes'], 'strength', 'charisma'),
    meal('Bear Steak', ['Bear', 'Garlic', 'Fermented Sauces'], 'strength', 'constitution'),
    meal('Scotch Egg', ['Boiled Goose Egg', 'Sausages', 'Wheat Flour'], 'strength', 'constitution'),
    meal('Boiled Beef', ['Beef', 'Horseradish Root', 'Carrots', 'Salt'], 'strength', 'constitution'),
    meal('Meat Pies', ['Beef', 'Wheat Flour', 'Lard', 'Onions'], 'strength', 'constitution'),
    meal('Sausages and Mash', ['Sausages', 'Potatoes', 'Onions', 'Mustard Seed Paste'], 'strength', 'constitution'),

    // === GAME ===
    meal('Spit-roast Quail', ['Quail', 'Grapes'], 'dexterity'),
    meal('Duck with Cherries', ['Duck Confit', 'Cherries'], 'dexterity', 'charisma'),
    meal('Roast Venison', ['Venison', 'Berries', 'Salt'], 'strength', 'intuition'),
    meal('Spit-roast Boar', ['Boar', 'Apples', 'Salt'], 'strength', 'constitution'),
    meal('Roast Pheasant', ['Pheasant', 'Churned Butter', 'Chestnuts'], 'dexterity', 'charisma'),
    meal('Braised Partridge', ['Partridge', 'Pears', 'Cabbage'], 'dexterity', 'intuition'),
    meal('Rabbit Stew', ['Rabbit', 'Carrots', 'Onions', 'Herbal Mixes'], 'dexterity', 'constitution'),
    meal('Roast Goose', ['Goose', 'Apples', 'Onions', 'Plums'], 'strength', 'charisma'),

    // === FISH ===
    meal('Grilled River Fish', ['River Fish', 'Salt'], 'intuition'),
    meal('Clam Broth', ['Clams', 'Onions'], 'intuition', 'constitution'),
    meal('Baked Carp', ['River Fish', 'Churned Butter', 'Herbal Mixes'], 'intuition', 'dexterity'),
    meal('Steamed Mussels', ['Mussels', 'Garlic', 'Leeks'], 'intuition', 'charisma'),
    meal('Oyster Stew', ['Oysters', 'Milk', 'Churned Butter'], 'intuition', 'constitution'),
    meal('Herring and Onions', ['Pickled Herring', 'Onions', 'Sour Cream'], 'intuition', 'knowledge'),
    meal('Smoked Trout with Horseradish', ['Smoked Trout', 'Horseradish Root', 'Sour Cream'], 'intuition', 'knowledge'),
    meal('Fisherman\'s Pie', ['Salted Sardines', 'Potatoes', 'Churned Butter'], 'intuition', 'constitution'),
    meal('Fish Chowder', ['Salted Cod', 'Potatoes', 'Milk', 'Onions'], 'intuition', 'constitution'),

    // === EGGS AND DAIRY ===
    meal('Poached Eggs in Vinegar', ['Farm-fresh Eggs', 'Vinegar'], 'knowledge', 'constitution'),
    meal('Curds and Honey', ['Cream Curds', 'Honey'], 'charisma', 'constitution'),
    meal('Cheese Spread', ['Soft Cheese', 'Churned Butter', 'Herbal Mixes'], 'knowledge', 'constitution'),
    meal('Ploughman\'s Lunch', ['Cheese Wheels', 'Pickles', 'Apples'], 'constitution', 'strength'),
    meal('Cheese and Onion Pasty', ['Hard Cheese', 'Onions', 'Wheat Flour', 'Lard'], 'constitution', 'knowledge'),
    meal('Cream Scones', ['Wheat Flour', 'Churned Butter', 'Clotted Cream', 'Berries'], 'charisma', 'constitution'),

    // === VEGETABLES, SOUPS AND STEWS ===
    meal('Pickled Beets', ['Beets', 'Vinegar'], 'knowledge'),
    meal('Braised Greens', ['Kale', 'Spinach', 'Garlic'], 'knowledge', 'constitution'),
    meal('Wild Greens Salad', ['Wild Greens', 'Radishes', 'Vinegar'], 'knowledge', 'dexterity'),
    meal('Roast Potatoes', ['Potatoes', 'Lard', 'Salt'], 'constitution', 'strength'),
    meal('Onion and Leek Soup', ['Onions', 'Leeks', 'Churned Butter'], 'constitution', 'knowledge'),
    meal('Garlic Broth with Egg', ['Garlic', 'Farm-fresh Eggs', 'Fresh Water'], 'constitution', 'intuition'),
    meal('Lentil and Barley Soup', ['Lentils', 'Pearl Barley', 'Onions'], 'constitution', 'knowledge'),
    meal('Mushroom Soup', ['Mushrooms', 'Milk', 'Garlic'], 'knowledge', 'intuition'),
    meal('Bean Soup', ['Beans', 'Carrots', 'Onions'], 'constitution', 'strength'),
    meal('Cabbage and Pork Stew', ['Cabbage', 'Salt Pork', 'Onions'], 'strength', 'constitution'),
    meal('Pottage', ['Peas', 'Leeks', 'Cabbage', 'Herbal Mixes'], 'constitution', 'knowledge'),
    meal('Mutton Stew', ['Mutton', 'Turnips', 'Potatoes', 'Onions'], 'strength', 'constitution'),
    meal('Root Vegetable Stew', ['Carrots', 'Turnips', 'Parsnips', 'Beets', 'Onions'], 'constitution', 'knowledge'),
    meal('Hunter\'s Stew', ['Rabbit', 'Smoked Sausage', 'Mushrooms', 'Cabbage', 'Onions'], 'strength', 'constitution'),

    // === FRUIT AND NUTS ===
    meal('Roasted Nuts', ['Nuts'], 'constitution'),
    meal('Roast Chestnuts', ['Chestnuts'], 'strength'),
    meal('Chilled Melon', ['Melons'], 'dexterity'),
    meal('Baked Apples', ['Apples', 'Honey'], 'dexterity', 'charisma'),
    meal('Candied Fruits', ['Dried Fruit', 'Honey'], 'charisma', 'dexterity'),
    meal('Honeyed Nuts', ['Hazelnuts', 'Honey'], 'charisma', 'dexterity'),
    meal('Honeyed Figs', ['Figs', 'Honey', 'Clotted Cream'], 'charisma', 'dexterity'),
    meal('Poached Pears', ['Pears', 'Honey', 'Herbal Mixes'], 'dexterity', 'charisma'),
    meal('Spiced Compote', ['Foraged Berries', 'Honey', 'Herbal Mixes'], 'dexterity', 'intuition'),
    meal('Stewed Fruits with Honey', ['Dried Apples', 'Raisins', 'Honey'], 'charisma', 'constitution'),
    meal('Pomegranate Salad', ['Pomegranates', 'Wild Greens', 'Walnuts'], 'dexterity', 'knowledge'),

    // === BAKING ===
    meal('Honey Cakes', ['Wheat Flour', 'Honey', 'Farm-fresh Eggs'], 'charisma'),
    meal('Shortbread', ['Wheat Flour', 'Churned Butter', 'Honey'], 'charisma', 'constitution'),
    meal('Seed Buns', ['Spelt', 'Wheat Flour', 'Honey'], 'charisma', 'constitution'),
    meal('Apple Turnovers', ['Apples', 'Wheat Flour', 'Churned Butter'], 'charisma', 'dexterity'),
    meal('Fig Rolls', ['Dried Figs', 'Wheat Flour', 'Honey'], 'charisma', 'dexterity'),
    meal('Gingerbread', ['Wheat Flour', 'Honey', 'Herbal Mixes', 'Churned Butter'], 'charisma', 'intuition'),
    meal('Fruit Tarts', ['Wheat Flour', 'Churned Butter', 'Cherries', 'Plums'], 'charisma', 'dexterity'),
    meal('Nut Pies', ['Walnuts', 'Honey', 'Wheat Flour', 'Churned Butter'], 'charisma', 'knowledge'),

    // === FOR THE ROAD ===
    meal('Rations (dried meat, hardtack, fruit)', ['Hardtack', 'Jerky', 'Dried Fruit'], 'constitution', 'strength'),
    meal('Traveler\'s Pies', ['Wheat Flour', 'Lard', 'Smoked Sausage', 'Potatoes'], 'strength', 'constitution'),

    // === DRINKS ===
    drink('Wine', ['Grapes'], 'charisma'),
    drink('Buttermilk', ['Milk'], 'constitution'),
    drink('Pomegranate Juice', ['Pomegranates'], 'dexterity'),
    drink('Herbal Teas', ['Herbal Mixes', 'Fresh Water'], 'knowledge', 'intuition'),
    drink('Hot Milk with Honey', ['Milk', 'Honey'], 'knowledge', 'constitution'),
    drink('Fermented Milk', ['Milk', 'Cream Curds'], 'constitution', 'knowledge'),
    drink('Cider', ['Apples', 'Fresh Water'], 'charisma', 'strength'),
    drink('Lager', ['Pearl Barley', 'Fresh Water'], 'strength'),
    drink('Mead', ['Honey', 'Fresh Water'], 'charisma', 'strength'),
    drink('Ale', ['Pearl Barley', 'Fresh Water', 'Herbal Mixes'], 'strength', 'charisma'),
    drink('Fruit Cordial', ['Berries', 'Honey', 'Fresh Water'], 'dexterity', 'charisma'),
    drink('Grog', ['Raisins', 'Honey', 'Fresh Water'], 'strength', 'charisma'),
    drink('Brandy', ['Grapes', 'Plums', 'Cherries'], 'charisma', 'intuition'),
    drink('Kvass', ['Rye Flour', 'Raisins', 'Fresh Water'], 'strength', 'constitution'),
    drink('Mulled Cider', ['Apples', 'Honey', 'Herbal Mixes', 'Fresh Water'], 'charisma', 'constitution'),
    drink('Wassail', ['Pearl Barley', 'Apples', 'Honey', 'Herbal Mixes', 'Fresh Water'], 'charisma', 'strength')
];
