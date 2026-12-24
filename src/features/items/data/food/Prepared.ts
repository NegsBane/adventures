/**
 * Drinks, sweets, soups, seasonings and what keeps on the road.
 *
 * The cooked and the preserved — anything that took a kitchen or a smokehouse.
 *
 * Split out of `utils/FoodIconGenerator.ts`, which held a two-thousand-seven-hundred-line
 * method of nothing but table entries in front of the four hundred lines of drawing that
 * are the point of the file. A registration function rather than a record, so that the
 * move changed nothing about any entry except the map it goes into.
 */

import { FoodIconConfig } from '../../types/FoodIcon';
export const registerPrepared = (into: Map<string, FoodIconConfig>): void => {
        // === DRINKS ===
        into.set('Ale', {
            name: 'Ale',
            primaryColor: '#DAA520',
            secondaryColor: '#F4A460',
            accentColor: '#FFFAF0',
            iconType: 'drink',
            specialFeatures: ['amber', 'foamy', 'alcoholic']
        });

        into.set('Mead', {
            name: 'Mead',
            primaryColor: '#FFD700',
            secondaryColor: '#F0E68C',
            accentColor: '#FFA500',
            iconType: 'drink',
            specialFeatures: ['golden', 'honey', 'sweet']
        });

        into.set('Wine', {
            name: 'Wine',
            primaryColor: '#8B0000',
            secondaryColor: '#A0522D',
            accentColor: '#DC143C',
            iconType: 'drink',
            specialFeatures: ['red', 'elegant', 'refined']
        });

        into.set('Fresh Water', {
            name: 'Fresh Water',
            primaryColor: '#87CEEB',
            secondaryColor: '#B0E0E6',
            accentColor: '#F0F8FF',
            iconType: 'drink',
            specialFeatures: ['clear', 'pure', 'essential']
        });

        // === TRAVEL FOODS ===
        into.set('Hardtack', {
            name: 'Hardtack',
            primaryColor: '#D2B48C',
            secondaryColor: '#DEB887',
            accentColor: '#F4A460',
            iconType: 'travel-food',
            specialFeatures: ['hard', 'square', 'preserved']
        });

        into.set('Jerky', {
            name: 'Jerky',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#654321',
            iconType: 'travel-food',
            specialFeatures: ['dried', 'strips', 'tough']
        });

        into.set('Dried Fruit', {
            name: 'Dried Fruit',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#DAA520',
            iconType: 'travel-food',
            specialFeatures: ['shriveled', 'concentrated', 'sweet']
        });

        into.set('Nuts', {
            name: 'Nuts',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'travel-food',
            specialFeatures: ['shell', 'protein', 'crunchy']
        });

        // === SWEETS & PASTRIES ===
        into.set('Honey Cakes', {
            name: 'Honey Cakes',
            primaryColor: '#DAA520',
            secondaryColor: '#F4A460',
            accentColor: '#FFD700',
            iconType: 'sweet',
            specialFeatures: ['golden', 'sweet', 'honey']
        });

        into.set('Fruit Tarts', {
            name: 'Fruit Tarts',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#FF6B6B',
            iconType: 'sweet',
            specialFeatures: ['pastry', 'fruit-topped', 'delicate']
        });

        into.set('Nut Pies', {
            name: 'Nut Pies',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#DEB887',
            iconType: 'sweet',
            specialFeatures: ['nuts', 'pie', 'rich']
        });

        into.set('Seed Buns', {
            name: 'Seed Buns',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#8B4513',
            iconType: 'sweet',
            specialFeatures: ['seeds', 'bun', 'topped']
        });

        into.set('Fig Rolls', {
            name: 'Fig Rolls',
            primaryColor: '#DEB887',
            secondaryColor: '#663399',
            accentColor: '#8B4513',
            iconType: 'sweet',
            specialFeatures: ['rolled', 'filled', 'fruit']
        });

        into.set('Apple Turnovers', {
            name: 'Apple Turnovers',
            primaryColor: '#DEB887',
            secondaryColor: '#FF6B6B',
            accentColor: '#D2B48C',
            iconType: 'sweet',
            specialFeatures: ['triangular', 'flaky', 'fruit-filled']
        });

        into.set('Shortbread', {
            name: 'Shortbread',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'sweet',
            specialFeatures: ['buttery', 'crumbly', 'rectangular']
        });

        into.set('Gingerbread', {
            name: 'Gingerbread',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#DAA520',
            iconType: 'sweet',
            specialFeatures: ['spiced', 'brown', 'shaped']
        });

        into.set('Mead-soaked Bread Pudding', {
            name: 'Mead-soaked Bread Pudding',
            primaryColor: '#DEB887',
            secondaryColor: '#DAA520',
            accentColor: '#F4A460',
            iconType: 'sweet',
            specialFeatures: ['soaked', 'custardy', 'alcoholic']
        });

        into.set('Sugar Candy', {
            name: 'Sugar Candy',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFD700',
            accentColor: '#FFFFFF',
            iconType: 'sweet',
            specialFeatures: ['crystalline', 'hard', 'sweet']
        });

        into.set('Honeyed Nuts', {
            name: 'Honeyed Nuts',
            primaryColor: '#8B4513',
            secondaryColor: '#DAA520',
            accentColor: '#FFD700',
            iconType: 'sweet',
            specialFeatures: ['glazed', 'sticky', 'nuts']
        });

        into.set('Candied Fruits', {
            name: 'Candied Fruits',
            primaryColor: '#FF6B6B',
            secondaryColor: '#FFD700',
            accentColor: '#90EE90',
            iconType: 'sweet',
            specialFeatures: ['glazed', 'sweet', 'preserved']
        });

        // === SOUPS & STEWS ===
        into.set('Pottage', {
            name: 'Pottage',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'soup',
            specialFeatures: ['thick', 'mixed', 'peasant']
        });

        into.set('Root Vegetable Stew', {
            name: 'Root Vegetable Stew',
            primaryColor: '#D2B48C',
            secondaryColor: '#F4A460',
            accentColor: '#FF6347',
            iconType: 'soup',
            specialFeatures: ['chunky', 'vegetables', 'hearty']
        });

        into.set('Lentil and Barley Soup', {
            name: 'Lentil and Barley Soup',
            primaryColor: '#8B4513',
            secondaryColor: '#DEB887',
            accentColor: '#90EE90',
            iconType: 'soup',
            specialFeatures: ['thick', 'grains', 'protein']
        });

        into.set('Hunter\'s Stew', {
            name: 'Hunter\'s Stew',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'soup',
            specialFeatures: ['meat', 'wild', 'hearty']
        });

        into.set('Fish Chowder', {
            name: 'Fish Chowder',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0F8FF',
            accentColor: '#F4A460',
            iconType: 'soup',
            specialFeatures: ['creamy', 'fish', 'thick']
        });

        into.set('Mutton Stew', {
            name: 'Mutton Stew',
            primaryColor: '#8B4513',
            secondaryColor: '#CD853F',
            accentColor: '#A0522D',
            iconType: 'soup',
            specialFeatures: ['meat', 'rich', 'fatty']
        });

        into.set('Garlic Broth with Egg', {
            name: 'Garlic Broth with Egg',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFD700',
            accentColor: '#90EE90',
            iconType: 'soup',
            specialFeatures: ['clear', 'aromatic', 'egg']
        });

        into.set('Onion and Leek Soup', {
            name: 'Onion and Leek Soup',
            primaryColor: '#F5DEB3',
            secondaryColor: '#90EE90',
            accentColor: '#DEB887',
            iconType: 'soup',
            specialFeatures: ['clear', 'mild', 'vegetables']
        });

        into.set('Cabbage and Pork Stew', {
            name: 'Cabbage and Pork Stew',
            primaryColor: '#90EE90',
            secondaryColor: '#CD853F',
            accentColor: '#8B4513',
            iconType: 'soup',
            specialFeatures: ['vegetables', 'meat', 'hearty']
        });

        into.set('Bone Broth', {
            name: 'Bone Broth',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#8B4513',
            iconType: 'soup',
            specialFeatures: ['clear', 'bones', 'nutritious']
        });

        into.set('Mushroom Soup', {
            name: 'Mushroom Soup',
            primaryColor: '#D2B48C',
            secondaryColor: '#8B4513',
            accentColor: '#90EE90',
            iconType: 'soup',
            specialFeatures: ['earthy', 'creamy', 'fungi']
        });

        into.set('Bean Soup', {
            name: 'Bean Soup',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#90EE90',
            iconType: 'soup',
            specialFeatures: ['thick', 'protein', 'legumes']
        });

        // === SEASONINGS & CONDIMENTS ===
        into.set('Salt', {
            name: 'Salt',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFFFF',
            accentColor: '#E6E6FA',
            iconType: 'vegetable',
            specialFeatures: ['crystalline', 'precious', 'white']
        });

        into.set('Mustard Seed Paste', {
            name: 'Mustard Seed Paste',
            primaryColor: '#DAA520',
            secondaryColor: '#F4A460',
            accentColor: '#8B4513',
            iconType: 'vegetable',
            specialFeatures: ['paste', 'spicy', 'yellow']
        });

        into.set('Vinegar', {
            name: 'Vinegar',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'drink',
            specialFeatures: ['liquid', 'sour', 'clear']
        });

        into.set('Lard', {
            name: 'Lard',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['fatty', 'white', 'cooking']
        });

        into.set('Honey', {
            name: 'Honey',
            primaryColor: '#DAA520',
            secondaryColor: '#FFD700',
            accentColor: '#F4A460',
            iconType: 'sweet',
            specialFeatures: ['golden', 'sticky', 'natural']
        });

        into.set('Herbal Mixes', {
            name: 'Herbal Mixes',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['dried', 'aromatic', 'mixed']
        });

        into.set('Pickles', {
            name: 'Pickles',
            primaryColor: '#90EE90',
            secondaryColor: '#228B22',
            accentColor: '#F5DEB3',
            iconType: 'vegetable',
            specialFeatures: ['preserved', 'sour', 'vegetables']
        });

        into.set('Fermented Sauces', {
            name: 'Fermented Sauces',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'fish',
            specialFeatures: ['liquid', 'umami', 'strong']
        });

        into.set('Cheese Spread', {
            name: 'Cheese Spread',
            primaryColor: '#F0E68C',
            secondaryColor: '#DEB887',
            accentColor: '#F5F5DC',
            iconType: 'dairy',
            specialFeatures: ['soft', 'spreadable', 'creamy']
        });

        into.set('Horseradish Root', {
            name: 'Horseradish Root',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#228B22',
            iconType: 'vegetable',
            specialFeatures: ['root', 'spicy', 'white']
        });

        // === MORE DRINKS ===
        into.set('Herbal Teas', {
            name: 'Herbal Teas',
            primaryColor: '#90EE90',
            secondaryColor: '#228B22',
            accentColor: '#F5F5DC',
            iconType: 'drink',
            specialFeatures: ['hot', 'aromatic', 'medicinal']
        });

        into.set('Fermented Milk', {
            name: 'Fermented Milk',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#F0E68C',
            iconType: 'drink',
            specialFeatures: ['tangy', 'cultured', 'thick']
        });

        into.set('Fruit Cordial', {
            name: 'Fruit Cordial',
            primaryColor: '#FF6B6B',
            secondaryColor: '#DC143C',
            accentColor: '#F5F5DC',
            iconType: 'drink',
            specialFeatures: ['sweet', 'fruit', 'concentrated']
        });

        into.set('Cider', {
            name: 'Cider',
            primaryColor: '#DAA520',
            secondaryColor: '#F4A460',
            accentColor: '#FFFAF0',
            iconType: 'drink',
            specialFeatures: ['apple', 'fizzy', 'amber']
        });

        into.set('Mulled Cider', {
            name: 'Mulled Cider',
            primaryColor: '#8B4513',
            secondaryColor: '#DAA520',
            accentColor: '#F4A460',
            iconType: 'drink',
            specialFeatures: ['spiced', 'hot', 'warming']
        });

        into.set('Lager', {
            name: 'Lager',
            primaryColor: '#F4A460',
            secondaryColor: '#DAA520',
            accentColor: '#FFFAF0',
            iconType: 'drink',
            specialFeatures: ['light', 'crisp', 'cold']
        });

        into.set('Grog', {
            name: 'Grog',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'drink',
            specialFeatures: ['diluted', 'rum', 'sailor']
        });

        into.set('Brandy', {
            name: 'Brandy',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#DAA520',
            iconType: 'drink',
            specialFeatures: ['strong', 'distilled', 'amber']
        });

        into.set('Whiskey', {
            name: 'Whiskey',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#DAA520',
            iconType: 'drink',
            specialFeatures: ['strong', 'grain', 'aged']
        });

        into.set('Rum', {
            name: 'Rum',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#DAA520',
            iconType: 'drink',
            specialFeatures: ['strong', 'molasses', 'pirates']
        });

        into.set('Gin', {
            name: 'Gin',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0F8FF',
            accentColor: '#90EE90',
            iconType: 'drink',
            specialFeatures: ['clear', 'juniper', 'botanical']
        });

        into.set('Port Wine', {
            name: 'Port Wine',
            primaryColor: '#8B0000',
            secondaryColor: '#DC143C',
            accentColor: '#663399',
            iconType: 'drink',
            specialFeatures: ['sweet', 'fortified', 'dark']
        });

        into.set('Sherry', {
            name: 'Sherry',
            primaryColor: '#DAA520',
            secondaryColor: '#F4A460',
            accentColor: '#8B4513',
            iconType: 'drink',
            specialFeatures: ['fortified', 'amber', 'spanish']
        });

        // === MORE TRAVEL & RATION FOODS ===
        into.set('Cheese Wheels', {
            name: 'Cheese Wheels',
            primaryColor: '#F0E68C',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'dairy',
            specialFeatures: ['wheel', 'aged', 'portable']
        });

        into.set('Oat Cakes', {
            name: 'Oat Cakes',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['flat', 'oats', 'portable']
        });

        into.set('Flatbread Wraps', {
            name: 'Flatbread Wraps',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['flat', 'flexible', 'wrapping']
        });

        into.set('Smoked Sausage', {
            name: 'Smoked Sausage',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['preserved', 'smoky', 'portable']
        });

        into.set('Walnuts', {
            name: 'Walnuts',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'travel-food',
            specialFeatures: ['brain-shaped', 'hard-shell', 'rich']
        });

        into.set('Hazelnuts', {
            name: 'Hazelnuts',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#8B4513',
            iconType: 'travel-food',
            specialFeatures: ['round', 'small', 'sweet']
        });

        into.set('Chestnuts', {
            name: 'Chestnuts',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#DEB887',
            iconType: 'travel-food',
            specialFeatures: ['large', 'starchy', 'roasted']
        });

        into.set('Traveler\'s Pies', {
            name: 'Traveler\'s Pies',
            primaryColor: '#DEB887',
            secondaryColor: '#8B4513',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['pastry', 'handheld', 'filling']
        });

        into.set('Foraged Berries', {
            name: 'Foraged Berries',
            primaryColor: '#8B0000',
            secondaryColor: '#DC143C',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['wild', 'small', 'mixed']
        });

        into.set('Wild Roots', {
            name: 'Wild Roots',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'vegetable',
            specialFeatures: ['foraged', 'starchy', 'survival']
        });

        // === PASTAS & DUMPLINGS ===
        into.set('Egg Noodles', {
            name: 'Egg Noodles',
            primaryColor: '#F0E68C',
            secondaryColor: '#DEB887',
            accentColor: '#FFD700',
            iconType: 'soup',
            specialFeatures: ['long', 'yellow', 'pasta']
        });

        into.set('Root Dumplings', {
            name: 'Root Dumplings',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'soup',
            specialFeatures: ['round', 'doughy', 'boiled']
        });

        into.set('Potato Dumplings', {
            name: 'Potato Dumplings',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'soup',
            specialFeatures: ['round', 'potato', 'heavy']
        });

        into.set('Herb Dumplings', {
            name: 'Herb Dumplings',
            primaryColor: '#90EE90',
            secondaryColor: '#228B22',
            accentColor: '#F5F5DC',
            iconType: 'soup',
            specialFeatures: ['green', 'herbed', 'flavored']
        });

        into.set('Spaetzle', {
            name: 'Spaetzle',
            primaryColor: '#F0E68C',
            secondaryColor: '#DEB887',
            accentColor: '#F5F5DC',
            iconType: 'soup',
            specialFeatures: ['tiny', 'irregular', 'german']
        });

        // === ADDITIONAL PRESERVED FOODS ===
        into.set('Poached Eggs in Vinegar', {
            name: 'Poached Eggs in Vinegar',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFD700',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['preserved', 'oval', 'tangy']
        });

        into.set('Boiled Goose Egg', {
            name: 'Boiled Goose Egg',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#FFD700',
            iconType: 'dairy',
            specialFeatures: ['large', 'oval', 'rich']
        });

        into.set('Cream Curds', {
            name: 'Cream Curds',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['lumpy', 'white', 'fresh']
        });

        into.set('Dried Apples', {
            name: 'Dried Apples',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#DAA520',
            iconType: 'fruit',
            specialFeatures: ['shriveled', 'sweet', 'preserved']
        });

        into.set('Dried Figs', {
            name: 'Dried Figs',
            primaryColor: '#8B4513',
            secondaryColor: '#663399',
            accentColor: '#A0522D',
            iconType: 'fruit',
            specialFeatures: ['wrinkled', 'sweet', 'mediterranean']
        });

        into.set('Fruit Leathers', {
            name: 'Fruit Leathers',
            primaryColor: '#8B0000',
            secondaryColor: '#DC143C',
            accentColor: '#8B4513',
            iconType: 'fruit',
            specialFeatures: ['chewy', 'flat', 'concentrated']
        });

        into.set('Stewed Fruits with Honey', {
            name: 'Stewed Fruits with Honey',
            primaryColor: '#DC143C',
            secondaryColor: '#DAA520',
            accentColor: '#FFD700',
            iconType: 'fruit',
            specialFeatures: ['soft', 'sweet', 'syrupy']
        });

        into.set('Spiced Compote', {
            name: 'Spiced Compote',
            primaryColor: '#8B0000',
            secondaryColor: '#8B4513',
            accentColor: '#DAA520',
            iconType: 'fruit',
            specialFeatures: ['spiced', 'chunky', 'aromatic']
        });

        into.set('Wild Greens', {
            name: 'Wild Greens',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['wild', 'bitter', 'foraged']
        });

        into.set('Nettles', {
            name: 'Nettles',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['stinging', 'medicinal', 'green']
        });

        into.set('Sorrel', {
            name: 'Sorrel',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['sour', 'lemony', 'green']
        });

        into.set('Dandelion Leaves', {
            name: 'Dandelion Leaves',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#FFD700',
            iconType: 'vegetable',
            specialFeatures: ['bitter', 'jagged', 'weed']
        });

        into.set('Lentils', {
            name: 'Lentils',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['lens-shaped', 'protein', 'legume']
        });

        into.set('Beans', {
            name: 'Beans',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['kidney-shaped', 'protein', 'legume']
        });

        into.set('Split Peas', {
            name: 'Split Peas',
            primaryColor: '#90EE90',
            secondaryColor: '#228B22',
            accentColor: '#F5F5DC',
            iconType: 'vegetable',
            specialFeatures: ['split', 'dried', 'soup']
        });

        into.set('Black Beans', {
            name: 'Black Beans',
            primaryColor: '#2F4F4F',
            secondaryColor: '#4682B4',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['dark', 'protein', 'earthy']
        });

        into.set('Broad Beans', {
            name: 'Broad Beans',
            primaryColor: '#90EE90',
            secondaryColor: '#228B22',
            accentColor: '#F5F5DC',
            iconType: 'vegetable',
            specialFeatures: ['large', 'flat', 'pods']
        });

        into.set('Runner Beans', {
            name: 'Runner Beans',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#DC143C',
            iconType: 'vegetable',
            specialFeatures: ['long-pods', 'climbing', 'flowers']
        });
};
