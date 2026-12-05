/**
 * Fish, dairy, vegetables and fruit.
 *
 * Everything that came out of the water or the ground and has not been cooked yet.
 *
 * Split out of `utils/FoodIconGenerator.ts`, which held a two-thousand-seven-hundred-line
 * method of nothing but table entries in front of the four hundred lines of drawing that
 * are the point of the file. A registration function rather than a record, so that the
 * move changed nothing about any entry except the map it goes into.
 */

import { FoodIconConfig } from '../../types/FoodIcon';
export const registerProduce = (into: Map<string, FoodIconConfig>): void => {
        // === FISH ===
        into.set('Smoked Trout', {
            name: 'Smoked Trout',
            primaryColor: '#F4A460',
            secondaryColor: '#DEB887',
            accentColor: '#8B4513',
            iconType: 'fish',
            specialFeatures: ['smoked', 'preserved', 'flaky']
        });

        into.set('Baked Carp', {
            name: 'Baked Carp',
            primaryColor: '#DAA520',
            secondaryColor: '#CD853F',
            accentColor: '#F4A460',
            iconType: 'fish',
            specialFeatures: ['freshwater', 'scales', 'whole']
        });

        into.set('Pickled Herring', {
            name: 'Pickled Herring',
            primaryColor: '#708090',
            secondaryColor: '#C0C0C0',
            accentColor: '#F0F8FF',
            iconType: 'fish',
            specialFeatures: ['preserved', 'silver', 'small']
        });

        into.set('Salted Cod', {
            name: 'Salted Cod',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0F8FF',
            accentColor: '#DCDCDC',
            iconType: 'fish',
            specialFeatures: ['preserved', 'white', 'flaky']
        });

        into.set('Salmon', {
            name: 'Salmon',
            primaryColor: '#FA8072',
            secondaryColor: '#F4A460',
            accentColor: '#CD853F',
            iconType: 'fish',
            specialFeatures: ['pink', 'fatty', 'migratory']
        });

        into.set('Mackerel', {
            name: 'Mackerel',
            primaryColor: '#4682B4',
            secondaryColor: '#5F9EA0',
            accentColor: '#708090',
            iconType: 'fish',
            specialFeatures: ['oily', 'striped', 'strong-flavor']
        });

        into.set('Sardines', {
            name: 'Sardines',
            primaryColor: '#4682B4',
            secondaryColor: '#5F9EA0',
            accentColor: '#708090',
            iconType: 'fish',
            specialFeatures: ['small', 'silver', 'school-fish']
        });

        into.set('Anchovies', {
            name: 'Anchovies',
            primaryColor: '#2F4F4F',
            secondaryColor: '#4682B4',
            accentColor: '#708090',
            iconType: 'fish',
            specialFeatures: ['tiny', 'salty', 'preserved']
        });

        into.set('Tuna', {
            name: 'Tuna',
            primaryColor: '#8B0000',
            secondaryColor: '#CD853F',
            accentColor: '#A0522D',
            iconType: 'fish',
            specialFeatures: ['red-meat', 'large', 'meaty']
        });

        into.set('Bass', {
            name: 'Bass',
            primaryColor: '#F0F8FF',
            secondaryColor: '#E6E6FA',
            accentColor: '#D3D3D3',
            iconType: 'fish',
            specialFeatures: ['white-fish', 'fresh-water', 'mild']
        });

        into.set('Pike', {
            name: 'Pike',
            primaryColor: '#F0F8FF',
            secondaryColor: '#E6E6FA',
            accentColor: '#D3D3D3',
            iconType: 'fish',
            specialFeatures: ['predator', 'lean', 'bony']
        });

        into.set('Perch', {
            name: 'Perch',
            primaryColor: '#F0F8FF',
            secondaryColor: '#E6E6FA',
            accentColor: '#FFD700',
            iconType: 'fish',
            specialFeatures: ['yellow', 'spiny', 'pan-fish']
        });

        into.set('Catfish', {
            name: 'Catfish',
            primaryColor: '#696969',
            secondaryColor: '#808080',
            accentColor: '#A9A9A9',
            iconType: 'fish',
            specialFeatures: ['bottom-feeder', 'whiskers', 'muddy']
        });

        into.set('Eel', {
            name: 'Eel',
            primaryColor: '#2F4F4F',
            secondaryColor: '#4682B4',
            accentColor: '#708090',
            iconType: 'fish',
            specialFeatures: ['snake-like', 'slimy', 'fatty']
        });

        into.set('Flounder', {
            name: 'Flounder',
            primaryColor: '#F5DEB3',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'fish',
            specialFeatures: ['flat', 'bottom-dweller', 'delicate']
        });

        into.set('Sole', {
            name: 'Sole',
            primaryColor: '#F5DEB3',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'fish',
            specialFeatures: ['flat', 'delicate', 'prized']
        });

        into.set('Haddock', {
            name: 'Haddock',
            primaryColor: '#F0F8FF',
            secondaryColor: '#E6E6FA',
            accentColor: '#D3D3D3',
            iconType: 'fish',
            specialFeatures: ['white-fish', 'mild', 'smoked']
        });

        into.set('Halibut', {
            name: 'Halibut',
            primaryColor: '#F0F8FF',
            secondaryColor: '#E6E6FA',
            accentColor: '#D3D3D3',
            iconType: 'fish',
            specialFeatures: ['huge', 'flat', 'firm-flesh']
        });

        into.set('Shellfish', {
            name: 'Shellfish',
            primaryColor: '#FF6347',
            secondaryColor: '#FF7F50',
            accentColor: '#CD853F',
            iconType: 'fish',
            specialFeatures: ['shell', 'sea-food', 'luxury']
        });

        into.set('Crab', {
            name: 'Crab',
            primaryColor: '#FF6347',
            secondaryColor: '#FF7F50',
            accentColor: '#CD853F',
            iconType: 'fish',
            specialFeatures: ['claws', 'shell', 'sweet']
        });

        into.set('Lobster', {
            name: 'Lobster',
            primaryColor: '#FF6347',
            secondaryColor: '#FF7F50',
            accentColor: '#8B0000',
            iconType: 'fish',
            specialFeatures: ['claws', 'luxury', 'expensive']
        });

        into.set('Shrimp', {
            name: 'Shrimp',
            primaryColor: '#FFC0CB',
            secondaryColor: '#FF7F50',
            accentColor: '#CD853F',
            iconType: 'fish',
            specialFeatures: ['curved', 'pink', 'small']
        });

        into.set('Mussels', {
            name: 'Mussels',
            primaryColor: '#2F4F4F',
            secondaryColor: '#4682B4',
            accentColor: '#708090',
            iconType: 'fish',
            specialFeatures: ['bivalve', 'dark-shell', 'cluster']
        });

        into.set('Oysters', {
            name: 'Oysters',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'fish',
            specialFeatures: ['bivalve', 'rough-shell', 'briny']
        });

        into.set('Clams', {
            name: 'Clams',
            primaryColor: '#F5DEB3',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'fish',
            specialFeatures: ['bivalve', 'buried', 'chewy']
        });

        into.set('Scallops', {
            name: 'Scallops',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#FFD700',
            iconType: 'fish',
            specialFeatures: ['fan-shell', 'sweet', 'tender']
        });

        into.set('Squid', {
            name: 'Squid',
            primaryColor: '#F5F5DC',
            secondaryColor: '#E6E6FA',
            accentColor: '#D3D3D3',
            iconType: 'fish',
            specialFeatures: ['tentacles', 'ink', 'cephalopod']
        });

        into.set('Octopus', {
            name: 'Octopus',
            primaryColor: '#D2691E',
            secondaryColor: '#F4A460',
            accentColor: '#CD853F',
            iconType: 'fish',
            specialFeatures: ['eight-arms', 'intelligent', 'chewy']
        });

        // === DAIRY ===
        into.set('Farm-fresh Eggs', {
            name: 'Farm-fresh Eggs',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#FFD700',
            iconType: 'dairy',
            specialFeatures: ['oval', 'fresh', 'protein']
        });

        into.set('Soft Cheese', {
            name: 'Soft Cheese',
            primaryColor: '#FFFAF0',
            secondaryColor: '#F5F5DC',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['creamy', 'white', 'fresh']
        });

        into.set('Hard Cheese', {
            name: 'Hard Cheese',
            primaryColor: '#F0E68C',
            secondaryColor: '#DEB887',
            accentColor: '#DAA520',
            iconType: 'dairy',
            specialFeatures: ['aged', 'golden', 'wheel']
        });

        into.set('Churned Butter', {
            name: 'Churned Butter',
            primaryColor: '#FFFAF0',
            secondaryColor: '#F5F5DC',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['pale-yellow', 'creamy', 'rich']
        });

        into.set('Cream', {
            name: 'Cream',
            primaryColor: '#FFFAF0',
            secondaryColor: '#F5F5DC',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['thick', 'rich', 'white']
        });

        into.set('Milk', {
            name: 'Milk',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#E6E6FA',
            iconType: 'dairy',
            specialFeatures: ['white', 'liquid', 'fresh']
        });

        into.set('Yogurt', {
            name: 'Yogurt',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['thick', 'tangy', 'cultured']
        });

        into.set('Cottage Cheese', {
            name: 'Cottage Cheese',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#E6E6FA',
            iconType: 'dairy',
            specialFeatures: ['lumpy', 'white', 'mild']
        });

        into.set('Goat Cheese', {
            name: 'Goat Cheese',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'dairy',
            specialFeatures: ['tangy', 'crumbly', 'strong']
        });

        into.set('Blue Cheese', {
            name: 'Blue Cheese',
            primaryColor: '#F5F5DC',
            secondaryColor: '#6495ED',
            accentColor: '#4169E1',
            iconType: 'dairy',
            specialFeatures: ['moldy', 'blue-veins', 'strong']
        });

        into.set('Aged Cheese', {
            name: 'Aged Cheese',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#CD853F',
            iconType: 'dairy',
            specialFeatures: ['hard', 'sharp', 'crystalline']
        });

        into.set('Fresh Cheese', {
            name: 'Fresh Cheese',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['soft', 'mild', 'unaged']
        });

        into.set('Sheep Cheese', {
            name: 'Sheep Cheese',
            primaryColor: '#F0E68C',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'dairy',
            specialFeatures: ['rich', 'nutty', 'sheep-milk']
        });

        into.set('Smoked Cheese', {
            name: 'Smoked Cheese',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#8B4513',
            iconType: 'dairy',
            specialFeatures: ['smoky', 'brown', 'flavored']
        });

        into.set('Whey', {
            name: 'Whey',
            primaryColor: '#F0F8FF',
            secondaryColor: '#E6E6FA',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['liquid', 'byproduct', 'protein']
        });

        into.set('Buttermilk', {
            name: 'Buttermilk',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['tangy', 'thick', 'cultured']
        });

        into.set('Sour Cream', {
            name: 'Sour Cream',
            primaryColor: '#FFFAF0',
            secondaryColor: '#F5F5DC',
            accentColor: '#F0E68C',
            iconType: 'dairy',
            specialFeatures: ['thick', 'tangy', 'white']
        });

        into.set('Clotted Cream', {
            name: 'Clotted Cream',
            primaryColor: '#FFFAF0',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'dairy',
            specialFeatures: ['very-thick', 'golden', 'luxurious']
        });

        // === VEGETABLES ===
        into.set('Onions', {
            name: 'Onions',
            primaryColor: '#F5DEB3',
            secondaryColor: '#DEB887',
            accentColor: '#D2B48C',
            iconType: 'vegetable',
            specialFeatures: ['layered', 'round', 'papery-skin']
        });

        into.set('Garlic', {
            name: 'Garlic',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0F8FF',
            accentColor: '#E6E6FA',
            iconType: 'vegetable',
            specialFeatures: ['bulb', 'cloves', 'aromatic']
        });

        into.set('Carrots', {
            name: 'Carrots',
            primaryColor: '#FF8C00',
            secondaryColor: '#FFA500',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['orange', 'tapered', 'leafy-top']
        });

        into.set('Cabbage', {
            name: 'Cabbage',
            primaryColor: '#90EE90',
            secondaryColor: '#98FB98',
            accentColor: '#F0FFF0',
            iconType: 'vegetable',
            specialFeatures: ['leafy', 'round', 'layered']
        });

        into.set('Mushrooms', {
            name: 'Mushrooms',
            primaryColor: '#D2B48C',
            secondaryColor: '#F5DEB3',
            accentColor: '#8B4513',
            iconType: 'vegetable',
            specialFeatures: ['cap', 'stem', 'earthy']
        });

        into.set('Turnips', {
            name: 'Turnips',
            primaryColor: '#F5F5DC',
            secondaryColor: '#DEB887',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['root', 'round', 'white']
        });

        into.set('Parsnips', {
            name: 'Parsnips',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#DEB887',
            iconType: 'vegetable',
            specialFeatures: ['root', 'tapered', 'sweet']
        });

        into.set('Rutabaga', {
            name: 'Rutabaga',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['root', 'yellow', 'large']
        });

        into.set('Leeks', {
            name: 'Leeks',
            primaryColor: '#90EE90',
            secondaryColor: '#98FB98',
            accentColor: '#F5F5DC',
            iconType: 'vegetable',
            specialFeatures: ['long', 'layered', 'mild-onion']
        });

        into.set('Fennel', {
            name: 'Fennel',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['bulb', 'feathery', 'anise-flavor']
        });

        into.set('Celery', {
            name: 'Celery',
            primaryColor: '#90EE90',
            secondaryColor: '#98FB98',
            accentColor: '#F5F5DC',
            iconType: 'vegetable',
            specialFeatures: ['stalks', 'crisp', 'stringy']
        });

        into.set('Lettuce', {
            name: 'Lettuce',
            primaryColor: '#90EE90',
            secondaryColor: '#98FB98',
            accentColor: '#ADFF2F',
            iconType: 'vegetable',
            specialFeatures: ['leaves', 'crisp', 'mild']
        });

        into.set('Spinach', {
            name: 'Spinach',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['dark-green', 'iron-rich', 'tender']
        });

        into.set('Kale', {
            name: 'Kale',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['curly', 'tough', 'superfood']
        });

        into.set('Chard', {
            name: 'Chard',
            primaryColor: '#228B22',
            secondaryColor: '#FF6347',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['colorful-stems', 'leafy', 'bitter']
        });

        into.set('Arugula', {
            name: 'Arugula',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['peppery', 'delicate', 'rocket']
        });

        into.set('Watercress', {
            name: 'Watercress',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['peppery', 'aquatic', 'small-leaves']
        });

        into.set('Asparagus', {
            name: 'Asparagus',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['spears', 'tender-tips', 'seasonal']
        });

        into.set('Artichokes', {
            name: 'Artichokes',
            primaryColor: '#228B22',
            secondaryColor: '#90EE90',
            accentColor: '#F5F5DC',
            iconType: 'vegetable',
            specialFeatures: ['scaled', 'heart', 'thistle']
        });

        into.set('Brussels Sprouts', {
            name: 'Brussels Sprouts',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['mini-cabbage', 'bitter', 'small']
        });

        into.set('Cauliflower', {
            name: 'Cauliflower',
            primaryColor: '#F5F5DC',
            secondaryColor: '#FFFAF0',
            accentColor: '#E6E6FA',
            iconType: 'vegetable',
            specialFeatures: ['white', 'florets', 'mild']
        });

        into.set('Broccoli', {
            name: 'Broccoli',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['tree-like', 'florets', 'nutritious']
        });

        into.set('Radishes', {
            name: 'Radishes',
            primaryColor: '#FF6B6B',
            secondaryColor: '#FF8E8E',
            accentColor: '#F5F5DC',
            iconType: 'vegetable',
            specialFeatures: ['round', 'peppery', 'red']
        });

        into.set('Beets', {
            name: 'Beets',
            primaryColor: '#8B0000',
            secondaryColor: '#DC143C',
            accentColor: '#228B22',
            iconType: 'vegetable',
            specialFeatures: ['red', 'root', 'earthy']
        });

        into.set('Sweet Potatoes', {
            name: 'Sweet Potatoes',
            primaryColor: '#D2691E',
            secondaryColor: '#FF7F50',
            accentColor: '#F4A460',
            iconType: 'vegetable',
            specialFeatures: ['orange', 'sweet', 'root']
        });

        into.set('Potatoes', {
            name: 'Potatoes',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#F5DEB3',
            iconType: 'vegetable',
            specialFeatures: ['tuber', 'starchy', 'versatile']
        });

        into.set('Tomatoes', {
            name: 'Tomatoes',
            primaryColor: '#FF6347',
            secondaryColor: '#FF7F50',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['red', 'juicy', 'acidic']
        });

        into.set('Bell Peppers', {
            name: 'Bell Peppers',
            primaryColor: '#228B22',
            secondaryColor: '#FF6347',
            accentColor: '#FFD700',
            iconType: 'vegetable',
            specialFeatures: ['hollow', 'crisp', 'colorful']
        });

        into.set('Hot Peppers', {
            name: 'Hot Peppers',
            primaryColor: '#FF0000',
            secondaryColor: '#FF6347',
            accentColor: '#228B22',
            iconType: 'vegetable',
            specialFeatures: ['spicy', 'small', 'fiery']
        });

        into.set('Eggplant', {
            name: 'Eggplant',
            primaryColor: '#663399',
            secondaryColor: '#8A2BE2',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['purple', 'shiny', 'nightshade']
        });

        into.set('Zucchini', {
            name: 'Zucchini',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['green', 'tender', 'squash']
        });

        into.set('Squash', {
            name: 'Squash',
            primaryColor: '#F4A460',
            secondaryColor: '#DEB887',
            accentColor: '#FFD700',
            iconType: 'vegetable',
            specialFeatures: ['hard-shell', 'orange', 'winter']
        });

        into.set('Pumpkin', {
            name: 'Pumpkin',
            primaryColor: '#FF7F50',
            secondaryColor: '#F4A460',
            accentColor: '#228B22',
            iconType: 'vegetable',
            specialFeatures: ['large', 'orange', 'autumn']
        });

        into.set('Cucumber', {
            name: 'Cucumber',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['long', 'cool', 'watery']
        });

        into.set('Corn', {
            name: 'Corn',
            primaryColor: '#FFD700',
            secondaryColor: '#F4A460',
            accentColor: '#228B22',
            iconType: 'vegetable',
            specialFeatures: ['kernels', 'yellow', 'cob']
        });

        into.set('Peas', {
            name: 'Peas',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['pods', 'round', 'sweet']
        });

        into.set('Green Beans', {
            name: 'Green Beans',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['pods', 'long', 'crisp']
        });

        into.set('Lima Beans', {
            name: 'Lima Beans',
            primaryColor: '#F5F5DC',
            secondaryColor: '#F0E68C',
            accentColor: '#228B22',
            iconType: 'vegetable',
            specialFeatures: ['flat', 'large', 'buttery']
        });

        into.set('Herbs', {
            name: 'Herbs',
            primaryColor: '#228B22',
            secondaryColor: '#32CD32',
            accentColor: '#90EE90',
            iconType: 'vegetable',
            specialFeatures: ['aromatic', 'small-leaves', 'seasoning']
        });

        // === FRUITS ===
        into.set('Apples', {
            name: 'Apples',
            primaryColor: '#FF6B6B',
            secondaryColor: '#FF8E8E',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['round', 'shiny', 'stem']
        });

        into.set('Pears', {
            name: 'Pears',
            primaryColor: '#F0E68C',
            secondaryColor: '#F5DEB3',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['teardrop', 'smooth', 'sweet']
        });

        into.set('Grapes', {
            name: 'Grapes',
            primaryColor: '#8B008B',
            secondaryColor: '#9370DB',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['cluster', 'round', 'vine']
        });

        into.set('Berries', {
            name: 'Berries',
            primaryColor: '#8B0000',
            secondaryColor: '#DC143C',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['small', 'clustered', 'wild']
        });

        into.set('Peaches', {
            name: 'Peaches',
            primaryColor: '#FFCCCB',
            secondaryColor: '#FFD700',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['fuzzy', 'stone-fruit', 'sweet']
        });

        into.set('Apricots', {
            name: 'Apricots',
            primaryColor: '#F4A460',
            secondaryColor: '#FFD700',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['small', 'stone-fruit', 'orange']
        });

        into.set('Plums', {
            name: 'Plums',
            primaryColor: '#663399',
            secondaryColor: '#8A2BE2',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['purple', 'stone-fruit', 'sweet']
        });

        into.set('Cherries', {
            name: 'Cherries',
            primaryColor: '#8B0000',
            secondaryColor: '#DC143C',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['small', 'stone-fruit', 'stems']
        });

        into.set('Cranberries', {
            name: 'Cranberries',
            primaryColor: '#8B0000',
            secondaryColor: '#DC143C',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['tart', 'bog', 'small']
        });

        into.set('Blueberries', {
            name: 'Blueberries',
            primaryColor: '#4169E1',
            secondaryColor: '#6495ED',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['tiny', 'antioxidants', 'blue']
        });

        into.set('Raspberries', {
            name: 'Raspberries',
            primaryColor: '#DC143C',
            secondaryColor: '#FF6B6B',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['hollow', 'clusters', 'delicate']
        });

        into.set('Strawberries', {
            name: 'Strawberries',
            primaryColor: '#DC143C',
            secondaryColor: '#FF6B6B',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['heart-shaped', 'seeds-outside', 'sweet']
        });

        into.set('Gooseberries', {
            name: 'Gooseberries',
            primaryColor: '#90EE90',
            secondaryColor: '#98FB98',
            accentColor: '#228B22',
            iconType: 'fruit',
            specialFeatures: ['tart', 'striped', 'thorny-bush']
        });

        into.set('Elderberries', {
            name: 'Elderberries',
            primaryColor: '#663399',
            secondaryColor: '#8A2BE2',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['dark', 'clusters', 'medicinal']
        });

        into.set('Blackcurrants', {
            name: 'Blackcurrants',
            primaryColor: '#2F4F4F',
            secondaryColor: '#4682B4',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['dark', 'tart', 'vitamin-c']
        });

        into.set('Redcurrants', {
            name: 'Redcurrants',
            primaryColor: '#DC143C',
            secondaryColor: '#FF6B6B',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['translucent', 'tart', 'clusters']
        });

        into.set('Figs', {
            name: 'Figs',
            primaryColor: '#663399',
            secondaryColor: '#8A2BE2',
            accentColor: '#FFCCCB',
            iconType: 'fruit',
            specialFeatures: ['teardrop', 'seeds', 'mediterranean']
        });

        into.set('Dates', {
            name: 'Dates',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'fruit',
            specialFeatures: ['wrinkled', 'sweet', 'desert']
        });

        into.set('Raisins', {
            name: 'Raisins',
            primaryColor: '#8B4513',
            secondaryColor: '#A0522D',
            accentColor: '#D2B48C',
            iconType: 'fruit',
            specialFeatures: ['dried', 'wrinkled', 'sweet']
        });

        into.set('Prunes', {
            name: 'Prunes',
            primaryColor: '#2F4F4F',
            secondaryColor: '#4682B4',
            accentColor: '#663399',
            iconType: 'fruit',
            specialFeatures: ['dried-plums', 'wrinkled', 'digestive']
        });

        into.set('Citrus', {
            name: 'Citrus',
            primaryColor: '#FFD700',
            secondaryColor: '#FFA500',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['segments', 'acidic', 'vitamin-c']
        });

        into.set('Lemons', {
            name: 'Lemons',
            primaryColor: '#FFD700',
            secondaryColor: '#FFA500',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['sour', 'yellow', 'citrus']
        });

        into.set('Limes', {
            name: 'Limes',
            primaryColor: '#32CD32',
            secondaryColor: '#90EE90',
            accentColor: '#228B22',
            iconType: 'fruit',
            specialFeatures: ['sour', 'green', 'citrus']
        });

        into.set('Oranges', {
            name: 'Oranges',
            primaryColor: '#FFA500',
            secondaryColor: '#FF7F50',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['round', 'segments', 'vitamin-c']
        });

        into.set('Grapefruit', {
            name: 'Grapefruit',
            primaryColor: '#FFCCCB',
            secondaryColor: '#FFA500',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['large', 'bitter', 'pink']
        });

        into.set('Pomegranates', {
            name: 'Pomegranates',
            primaryColor: '#8B0000',
            secondaryColor: '#DC143C',
            accentColor: '#FFCCCB',
            iconType: 'fruit',
            specialFeatures: ['seeds', 'crown', 'exotic']
        });

        into.set('Persimmons', {
            name: 'Persimmons',
            primaryColor: '#FF7F50',
            secondaryColor: '#F4A460',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['orange', 'sweet', 'astringent']
        });

        into.set('Quinces', {
            name: 'Quinces',
            primaryColor: '#FFD700',
            secondaryColor: '#F4A460',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['hard', 'fragrant', 'ancient']
        });

        into.set('Melons', {
            name: 'Melons',
            primaryColor: '#90EE90',
            secondaryColor: '#98FB98',
            accentColor: '#FFD700',
            iconType: 'fruit',
            specialFeatures: ['large', 'juicy', 'summer']
        });

        into.set('Watermelon', {
            name: 'Watermelon',
            primaryColor: '#228B22',
            secondaryColor: '#FFCCCB',
            accentColor: '#2F4F4F',
            iconType: 'fruit',
            specialFeatures: ['huge', 'striped', 'watery']
        });

        into.set('Cantaloupe', {
            name: 'Cantaloupe',
            primaryColor: '#F4A460',
            secondaryColor: '#FFD700',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['netted', 'orange', 'sweet']
        });

        into.set('Honeydew', {
            name: 'Honeydew',
            primaryColor: '#F0FFF0',
            secondaryColor: '#90EE90',
            accentColor: '#228B22',
            iconType: 'fruit',
            specialFeatures: ['smooth', 'pale-green', 'sweet']
        });

        into.set('Coconut', {
            name: 'Coconut',
            primaryColor: '#8B4513',
            secondaryColor: '#F5F5DC',
            accentColor: '#228B22',
            iconType: 'fruit',
            specialFeatures: ['hairy', 'hard-shell', 'tropical']
        });

        into.set('Pineapple', {
            name: 'Pineapple',
            primaryColor: '#FFD700',
            secondaryColor: '#F4A460',
            accentColor: '#228B22',
            iconType: 'fruit',
            specialFeatures: ['spiky', 'crown', 'tropical']
        });

        into.set('Bananas', {
            name: 'Bananas',
            primaryColor: '#FFD700',
            secondaryColor: '#F4A460',
            accentColor: '#228B22',
            iconType: 'fruit',
            specialFeatures: ['curved', 'peel', 'tropical']
        });

        into.set('Plantains', {
            name: 'Plantains',
            primaryColor: '#228B22',
            secondaryColor: '#FFD700',
            accentColor: '#8B4513',
            iconType: 'fruit',
            specialFeatures: ['large-banana', 'starchy', 'cooking']
        });

        into.set('Kiwi', {
            name: 'Kiwi',
            primaryColor: '#8B4513',
            secondaryColor: '#90EE90',
            accentColor: '#2F4F4F',
            iconType: 'fruit',
            specialFeatures: ['fuzzy', 'green-inside', 'exotic']
        });

        into.set('Mango', {
            name: 'Mango',
            primaryColor: '#FFD700',
            secondaryColor: '#FF7F50',
            accentColor: '#90EE90',
            iconType: 'fruit',
            specialFeatures: ['tropical', 'stone-fruit', 'smooth']
        });

        into.set('Papaya', {
            name: 'Papaya',
            primaryColor: '#FF7F50',
            secondaryColor: '#FFD700',
            accentColor: '#2F4F4F',
            iconType: 'fruit',
            specialFeatures: ['tropical', 'seeds', 'orange']
        });

        into.set('Avocado', {
            name: 'Avocado',
            primaryColor: '#228B22',
            secondaryColor: '#90EE90',
            accentColor: '#8B4513',
            iconType: 'fruit',
            specialFeatures: ['fatty', 'green', 'pit']
        });
};
