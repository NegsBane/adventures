/**
 * What the kitchen added: the raw stuff recipes needed and the dishes they make.
 *
 * Every Hearth Bread wants flour, and there was none — the catalogue's food was nearly all
 * finished dishes, with nothing to make them *from*. So recipes (`crafting/data/Recipes.ts`)
 * brought sixteen ingredients with them, and a set of dishes to make sure every ingredient
 * already in the catalogue has somewhere to go.
 *
 * A few of those names were drawn already — Milk, Mussels, Mushroom Soup, Honeyed Nuts and
 * others sat in the tables beside this one with no item to wear them — so this file holds only
 * the ones that were not. Written more tersely than its neighbours: the shape is the same, and
 * forty-three copies of the same nine-line block would say nothing the helper does not.
 */

import { FoodIconConfig } from '../../types/FoodIcon';

type Look = [
    name: string,
    iconType: FoodIconConfig['iconType'],
    primaryColor: string,
    secondaryColor: string,
    accentColor: string,
    specialFeatures?: string[]
];

const LOOKS: Look[] = [
    // === INGREDIENTS ===
    ['Wheat Flour', 'soup', '#F5F5DC', '#FFF8DC', '#DEB887', ['grains']],
    ['Rye Flour', 'soup', '#D2B48C', '#C4A484', '#8B7355', ['grains']],
    ['Oats', 'soup', '#F5DEB3', '#DEB887', '#D2B48C', ['grains']],
    ['Millet', 'soup', '#F0E68C', '#EEE8AA', '#DAA520', ['grains']],
    ['Buckwheat', 'soup', '#8B7355', '#A0826D', '#5C4033', ['grains']],
    ['Spelt', 'soup', '#DEB887', '#D2B48C', '#A0522D', ['grains']],
    ['Chicken', 'meat', '#FFDAB9', '#F5CBA7', '#E9967A'],
    ['Beef', 'meat', '#B22222', '#CD5C5C', '#FFE4E1', ['striped']],
    ['River Fish', 'fish', '#708090', '#A9A9A9', '#C0C0C0', ['scales']],

    // === MEAT AND GAME ===
    ['Bear Steak', 'meat', '#5C1A1A', '#8B4513', '#A0522D', ['striped']],
    ['Scotch Egg', 'meat', '#CD853F', '#D2691E', '#FFD700', ['golden', 'filled']],
    ['Sausages and Mash', 'meat', '#8B4513', '#F5F5DC', '#A0522D'],
    ['Spit-roast Quail', 'meat', '#CD853F', '#D2691E', '#8B4513', ['golden']],
    ['Duck with Cherries', 'meat', '#A0522D', '#8B0000', '#DC143C', ['golden']],
    ['Roast Venison', 'meat', '#6B2D2D', '#8B4513', '#4B0082'],
    ['Spit-roast Boar', 'meat', '#8B4513', '#A0522D', '#CD853F', ['golden']],
    ['Roast Pheasant', 'meat', '#B8860B', '#CD853F', '#8B4513', ['golden']],
    ['Braised Partridge', 'meat', '#A0522D', '#BC8F8F', '#9ACD32'],
    ['Roast Goose', 'meat', '#D2691E', '#CD853F', '#8B4513', ['golden']],
    ['Rabbit Stew', 'soup', '#8B5A2B', '#CD853F', '#FF8C00'],

    // === FISH ===
    ['Herring and Onions', 'fish', '#B0C4DE', '#F5F5DC', '#DDA0DD'],
    ['Smoked Trout with Horseradish', 'fish', '#CD853F', '#F5F5DC', '#8B4513', ['scales']],
    ['Fisherman\'s Pie', 'soup', '#F5DEB3', '#DAA520', '#B0C4DE'],

    // === EGGS AND DAIRY ===
    ['Curds and Honey', 'dairy', '#FFFAF0', '#FFD700', '#F0E68C'],
    ['Ploughman\'s Lunch', 'dairy', '#FFD700', '#8B4513', '#9ACD32', ['wheel']],
    ['Cheese and Onion Pasty', 'bread', '#DAA520', '#F4A460', '#FFD700', ['glazed']],
    ['Cream Scones', 'bread', '#F5DEB3', '#FFFAF0', '#DC143C', ['round']],
    ['Rice Pudding', 'soup', '#FFFAF0', '#F5F5DC', '#D2B48C', ['grains']],

    // === VEGETABLES ===
    ['Pickled Beets', 'vegetable', '#8B0000', '#C71585', '#228B22'],
    ['Braised Greens', 'vegetable', '#2E8B57', '#228B22', '#006400', ['layered']],
    ['Wild Greens Salad', 'vegetable', '#6B8E23', '#9ACD32', '#FF6347', ['layered']],
    ['Roast Potatoes', 'vegetable', '#DAA520', '#CD853F', '#F4A460'],

    // === FRUIT AND NUTS ===
    ['Roasted Nuts', 'sweet', '#8B4513', '#A0522D', '#D2691E'],
    ['Roast Chestnuts', 'sweet', '#5C4033', '#8B4513', '#DEB887'],
    ['Chilled Melon', 'fruit', '#98FB98', '#90EE90', '#FFA07A'],
    ['Baked Apples', 'fruit', '#B22222', '#CD853F', '#FFD700'],
    ['Honeyed Figs', 'fruit', '#6B2D5C', '#FFD700', '#FFFAF0', ['teardrop']],
    ['Poached Pears', 'fruit', '#DAA520', '#F0E68C', '#8B0000', ['teardrop']],
    ['Pomegranate Salad', 'vegetable', '#9ACD32', '#DC143C', '#8B4513', ['layered']],

    // === DRINKS ===
    ['Pomegranate Juice', 'drink', '#B22222', '#DC143C', '#FFB6C1', ['clear']],
    ['Hot Milk with Honey', 'drink', '#FFFAF0', '#FFF8DC', '#FFD700'],
    ['Kvass', 'drink', '#5C4033', '#8B4513', '#D2B48C', ['foamy']],
    ['Wassail', 'drink', '#B8860B', '#CD853F', '#FFFAF0', ['foamy']]
];

export const registerKitchen = (into: Map<string, FoodIconConfig>): void => {
    for (const [name, iconType, primaryColor, secondaryColor, accentColor, specialFeatures] of LOOKS) {
        into.set(name, { name, iconType, primaryColor, secondaryColor, accentColor, specialFeatures });
    }
};
