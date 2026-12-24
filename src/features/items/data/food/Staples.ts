/**
 * Bread, grain and meat: what a kitchen starts from.
 *
 * Breads and porridges through butchered and game meat.
 *
 * Split out of `utils/FoodIconGenerator.ts`, which held a two-thousand-seven-hundred-line
 * method of nothing but table entries in front of the four hundred lines of drawing that
 * are the point of the file. A registration function rather than a record, so that the
 * move changed nothing about any entry except the map it goes into.
 */

import { FoodIconConfig } from '../../types/FoodIcon';
export const registerStaples = (into: Map<string, FoodIconConfig>): void => {
        // === BREADS ===
        into.set('Hearth Bread', {
            name: 'Hearth Bread',
            primaryColor: '#D2B48C',
            secondaryColor: '#DEB887',
            accentColor: '#F4A460',
            iconType: 'bread',
            specialFeatures: ['round', 'crusty', 'traditional']
        });

        into.set('Rye Bread', {
            name: 'Rye Bread',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['dark', 'dense', 'grains']
        });

        into.set('Barley Bread', {
            name: 'Barley Bread',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#F4A460',
            iconType: 'bread',
            specialFeatures: ['coarse', 'rustic', 'grains']
        });

        into.set('Oatcakes', {
            name: 'Oatcakes',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['flat', 'round', 'textured']
        });

        into.set('Flatbread', {
            name: 'Flatbread',
            primaryColor: '#F4A460',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['flat', 'simple', 'versatile']
        });

        into.set('Seeded Loaves', {
            name: 'Seeded Loaves',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#8B4513',
            iconType: 'bread',
            specialFeatures: ['seeds', 'textured', 'nutritious']
        });

        into.set('Honey-glazed Buns', {
            name: 'Honey-glazed Buns',
            primaryColor: '#F4A460',
            secondaryColor: '#FFD700',
            accentColor: '#FFA500',
            iconType: 'bread',
            specialFeatures: ['sweet', 'glazed', 'shiny']
        });

        into.set('Black Bread', {
            name: 'Black Bread',
            primaryColor: '#2F2F2F',
            secondaryColor: '#654321',
            accentColor: '#8B4513',
            iconType: 'bread',
            specialFeatures: ['dark', 'dense', 'hearty']
        });

        into.set('Peasant Bread', {
            name: 'Peasant Bread',
            primaryColor: '#A0522D',
            secondaryColor: '#8B4513',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['coarse', 'rough', 'basic']
        });

        into.set('Trenchers', {
            name: 'Trenchers',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'bread',
            specialFeatures: ['stale', 'thick', 'plate']
        });

        into.set('Sourdough Bread', {
            name: 'Sourdough Bread',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#F4A460',
            iconType: 'bread',
            specialFeatures: ['round', 'crusty', 'sour']
        });

        into.set('Brown Bread', {
            name: 'Brown Bread',
            primaryColor: '#A0522D',
            secondaryColor: '#8B4513',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['round', 'whole-grain', 'nutritious']
        });

        into.set('Hardtack Biscuits', {
            name: 'Hardtack Biscuits',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['hard', 'holes', 'preserved']
        });

        into.set('Sweet Rolls', {
            name: 'Sweet Rolls',
            primaryColor: '#DEB887',
            secondaryColor: '#F4A460',
            accentColor: '#FFD700',
            iconType: 'bread',
            specialFeatures: ['round', 'sweet', 'glazed']
        });

        into.set('Herb Bread', {
            name: 'Herb Bread',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#90EE90',
            iconType: 'bread',
            specialFeatures: ['round', 'herbs', 'seasoned']
        });

        into.set('Bannocks', {
            name: 'Bannocks',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['flat', 'rustic', 'campfire']
        });

        into.set('Crackers', {
            name: 'Crackers',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['thin', 'crispy', 'holes']
        });

        into.set('White Bread', {
            name: 'White Bread',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'bread',
            specialFeatures: ['round', 'soft', 'refined']
        });

        into.set('Pumpernickel', {
            name: 'Pumpernickel',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#A0522D',
            iconType: 'bread',
            specialFeatures: ['dark', 'dense', 'sweet']
        });

        into.set('Pita Bread', {
            name: 'Pita Bread',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'bread',
            specialFeatures: ['flat', 'pocket', 'mediterranean']
        });

        into.set('Naan', {
            name: 'Naan',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'bread',
            specialFeatures: ['flat', 'soft', 'tandoor']
        });

        into.set('Focaccia', {
            name: 'Focaccia',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#90EE90',
            iconType: 'bread',
            specialFeatures: ['flat', 'herbs', 'dimpled']
        });

        into.set('Pretzels', {
            name: 'Pretzels',
            primaryColor: '#DEB887',
            secondaryColor: '#A0522D',
            accentColor: '#F5F5DC',
            iconType: 'bread',
            specialFeatures: ['twisted', 'salted', 'boiled']
        });

        into.set('Baguettes', {
            name: 'Baguettes',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#F4A460',
            iconType: 'bread',
            specialFeatures: ['long', 'crusty', 'slashed']
        });

        into.set('Cornbread', {
            name: 'Cornbread',
            primaryColor: '#F4A460',
            secondaryColor: '#DEB887',
            accentColor: '#FFD700',
            iconType: 'bread',
            specialFeatures: ['square', 'yellow', 'cornmeal']
        });

        into.set('Muffins', {
            name: 'Muffins',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#F4A460',
            iconType: 'bread',
            specialFeatures: ['round', 'sweet', 'topped']
        });

        into.set('Biscuits', {
            name: 'Biscuits',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#F5F5DC',
            iconType: 'bread',
            specialFeatures: ['round', 'flaky', 'buttery']
        });

        into.set('Scones', {
            name: 'Scones',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#F4A460',
            iconType: 'bread',
            specialFeatures: ['triangular', 'sweet', 'crumbly']
        });

        into.set('Crumpets', {
            name: 'Crumpets',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'bread',
            specialFeatures: ['round', 'holey', 'spongy']
        });

        // === GRAINS & PORRIDGES ===
        into.set('Barley Porridge', {
            name: 'Barley Porridge',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'soup',
            specialFeatures: ['thick', 'grains', 'hearty']
        });

        into.set('Oat Porridge', {
            name: 'Oat Porridge',
            primaryColor: '#F4A460',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'soup',
            specialFeatures: ['creamy', 'thick', 'nutritious']
        });

        into.set('Millet Mash', {
            name: 'Millet Mash',
            primaryColor: '#F0E68C',
            secondaryColor: '#F4A460',
            accentColor: '#DEB887',
            iconType: 'soup',
            specialFeatures: ['yellow', 'smooth', 'grains']
        });

        into.set('Wheat Mash', {
            name: 'Wheat Mash',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'soup',
            specialFeatures: ['creamy', 'thick', 'filling']
        });

        into.set('Buckwheat Stew', {
            name: 'Buckwheat Stew',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'soup',
            specialFeatures: ['thick', 'hearty', 'rustic']
        });

        into.set('Rice', {
            name: 'Rice',
            primaryColor: '#FFFAF0',
            secondaryColor: '#F5F5DC',
            accentColor: '#F0E68C',
            iconType: 'soup',
            specialFeatures: ['white', 'grains', 'imported']
        });

        into.set('Spelt Cakes', {
            name: 'Spelt Cakes',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#F4A460',
            iconType: 'bread',
            specialFeatures: ['ancient-grain', 'round', 'nutritious']
        });

        into.set('Quinoa', {
            name: 'Quinoa',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'soup',
            specialFeatures: ['small-grains', 'superfood', 'ancient']
        });

        into.set('Couscous', {
            name: 'Couscous',
            primaryColor: '#F4A460',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'soup',
            specialFeatures: ['tiny-grains', 'steamed', 'mediterranean']
        });

        into.set('Polenta', {
            name: 'Polenta',
            primaryColor: '#FFD700',
            secondaryColor: '#F4A460',
            accentColor: '#DEB887',
            iconType: 'soup',
            specialFeatures: ['yellow', 'cornmeal', 'creamy']
        });

        into.set('Wild Rice', {
            name: 'Wild Rice',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#A0522D',
            iconType: 'soup',
            specialFeatures: ['dark', 'long-grain', 'wild']
        });

        into.set('Amaranth', {
            name: 'Amaranth',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#F4A460',
            iconType: 'soup',
            specialFeatures: ['tiny-grains', 'ancient', 'protein-rich']
        });

        into.set('Farro', {
            name: 'Farro',
            primaryColor: '#D2B48C',
            secondaryColor: '#DEB887',
            accentColor: '#F4A460',
            iconType: 'soup',
            specialFeatures: ['ancient-wheat', 'chewy', 'nutty']
        });

        into.set('Pearl Barley', {
            name: 'Pearl Barley',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'soup',
            specialFeatures: ['polished', 'round', 'pearled']
        });

        into.set('Bulgur', {
            name: 'Bulgur',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#A0522D',
            iconType: 'soup',
            specialFeatures: ['cracked-wheat', 'parboiled', 'quick-cooking']
        });

        into.set('Grits', {
            name: 'Grits',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'soup',
            specialFeatures: ['corn', 'ground', 'creamy']
        });

        into.set('Semolina', {
            name: 'Semolina',
            primaryColor: '#F4A460',
            secondaryColor: '#DEB887',
            accentColor: '#FFD700',
            iconType: 'soup',
            specialFeatures: ['durum-wheat', 'coarse', 'pasta-flour']
        });

        into.set('Teff', {
            name: 'Teff',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'soup',
            specialFeatures: ['tiny', 'ethiopian', 'gluten-free']
        });

        // === MEATS ===
        into.set('Roast Chicken', {
            name: 'Roast Chicken',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['roasted', 'golden', 'poultry']
        });

        into.set('Boiled Beef', {
            name: 'Boiled Beef',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['dark', 'tender', 'chunks']
        });

        into.set('Pork Belly', {
            name: 'Pork Belly',
            primaryColor: '#F4A460',
            secondaryColor: '#DEB887',
            accentColor: '#FFFFFF',
            iconType: 'meat',
            specialFeatures: ['striped', 'fatty', 'layers']
        });

        into.set('Smoked Ham', {
            name: 'Smoked Ham',
            primaryColor: '#A0522D',
            secondaryColor: '#8B4513',
            accentColor: '#D2B48C',
            iconType: 'meat',
            specialFeatures: ['smoked', 'dark', 'preserved']
        });

        into.set('Roast Lamb', {
            name: 'Roast Lamb',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'meat',
            specialFeatures: ['roasted', 'tender', 'golden']
        });

        into.set('Salt Pork', {
            name: 'Salt Pork',
            primaryColor: '#F4A460',
            secondaryColor: '#DEB887',
            accentColor: '#FFFFFF',
            iconType: 'meat',
            specialFeatures: ['preserved', 'salty', 'white-fat']
        });

        into.set('Bacon Strips', {
            name: 'Bacon Strips',
            primaryColor: '#A0522D',
            secondaryColor: '#F4A460',
            accentColor: '#8B4513',
            iconType: 'meat',
            specialFeatures: ['striped', 'crispy', 'strips']
        });

        into.set('Duck Confit', {
            name: 'Duck Confit',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['rich', 'dark', 'preserved']
        });

        into.set('Sausages', {
            name: 'Sausages',
            primaryColor: '#A0522D',
            secondaryColor: '#8B4513',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['cylindrical', 'spiced', 'linked']
        });

        into.set('Meat Pies', {
            name: 'Meat Pies',
            primaryColor: '#DEB887',
            secondaryColor: '#8B4513',
            accentColor: '#D2B48C',
            iconType: 'meat',
            specialFeatures: ['pastry', 'filled', 'baked']
        });

        // === GAME MEATS ===
        into.set('Venison', {
            name: 'Venison',
            primaryColor: '#8B0000',
            secondaryColor: '#A0522D',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['wild', 'lean', 'dark-red']
        });

        into.set('Boar', {
            name: 'Boar',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['wild', 'tough', 'dark']
        });

        into.set('Rabbit', {
            name: 'Rabbit',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#F4A460',
            iconType: 'meat',
            specialFeatures: ['lean', 'light', 'small-game']
        });

        into.set('Pheasant', {
            name: 'Pheasant',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'meat',
            specialFeatures: ['game-bird', 'lean', 'noble']
        });

        into.set('Goose', {
            name: 'Goose',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#8B4513',
            iconType: 'meat',
            specialFeatures: ['fatty', 'rich', 'waterfowl']
        });

        into.set('Turkey', {
            name: 'Turkey',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['large-bird', 'lean', 'festive']
        });

        into.set('Quail', {
            name: 'Quail',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['tiny-bird', 'delicate', 'game']
        });

        into.set('Partridge', {
            name: 'Partridge',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#8B4513',
            iconType: 'meat',
            specialFeatures: ['game-bird', 'plump', 'wild']
        });

        into.set('Elk', {
            name: 'Elk',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['large-game', 'lean', 'wild']
        });

        into.set('Moose', {
            name: 'Moose',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['massive', 'dark', 'northern']
        });

        into.set('Bison', {
            name: 'Bison',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['massive', 'lean', 'grassland']
        });

        into.set('Bear', {
            name: 'Bear',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['fatty', 'strong', 'dangerous']
        });

        into.set('Deer', {
            name: 'Deer',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['lean', 'tender', 'forest']
        });

        into.set('Mutton', {
            name: 'Mutton',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#8B4513',
            iconType: 'meat',
            specialFeatures: ['sheep', 'strong-flavor', 'fatty']
        });

        into.set('Goat', {
            name: 'Goat',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['lean', 'tough', 'mountain']
        });

        into.set('Hare', {
            name: 'Hare',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['lean', 'fast', 'wild-rabbit']
        });

        into.set('Squirrel', {
            name: 'Squirrel',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#8B4513',
            iconType: 'meat',
            specialFeatures: ['tiny', 'tree-dweller', 'lean']
        });

        into.set('Pigeon', {
            name: 'Pigeon',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#8B4513',
            iconType: 'meat',
            specialFeatures: ['city-bird', 'small', 'dark-meat']
        });

        into.set('Dove', {
            name: 'Dove',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['delicate', 'white-meat', 'peace-bird']
        });

        into.set('Wild Fowl', {
            name: 'Wild Fowl',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#8B4513',
            iconType: 'meat',
            specialFeatures: ['waterfowl', 'migratory', 'seasonal']
        });

        into.set('Offal', {
            name: 'Offal',
            primaryColor: '#8B0000',
            secondaryColor: '#CD853F',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['organs', 'nutritious', 'strong-flavor']
        });

        into.set('Blood Sausage', {
            name: 'Blood Sausage',
            primaryColor: '#8B0000',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['blood', 'dark', 'traditional']
        });

        into.set('Liver', {
            name: 'Liver',
            primaryColor: '#8B0000',
            secondaryColor: '#CD853F',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['organ', 'iron-rich', 'strong']
        });

        into.set('Kidney', {
            name: 'Kidney',
            primaryColor: '#8B0000',
            secondaryColor: '#CD853F',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['organ', 'kidney-shaped', 'filtering']
        });

        into.set('Heart', {
            name: 'Heart',
            primaryColor: '#8B0000',
            secondaryColor: '#CD853F',
            accentColor: '#A0522D',
            iconType: 'meat',
            specialFeatures: ['organ', 'muscle', 'lean']
        });

        into.set('Tongue', {
            name: 'Tongue',
            primaryColor: '#CD853F',
            secondaryColor: '#DEB887',
            accentColor: '#8B4513',
            iconType: 'meat',
            specialFeatures: ['organ', 'tender', 'delicacy']
        });

        into.set('Tripe', {
            name: 'Tripe',
            primaryColor: '#F5F5DC',
            secondaryColor: '#DEB887',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['stomach', 'chewy', 'traditional']
        });

        into.set('Marrow', {
            name: 'Marrow',
            primaryColor: '#F5F5DC',
            secondaryColor: '#DEB887',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['bone', 'fatty', 'rich']
        });

        into.set('Sweetbreads', {
            name: 'Sweetbreads',
            primaryColor: '#F5F5DC',
            secondaryColor: '#DEB887',
            accentColor: '#CD853F',
            iconType: 'meat',
            specialFeatures: ['glands', 'delicate', 'expensive']
        });
};
