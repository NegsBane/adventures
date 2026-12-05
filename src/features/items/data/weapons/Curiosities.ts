/**
 * Thrown, exotic, magical, siege and improvised.
 *
 * Whips, claws, shields, wands and the chair leg somebody picked up.
 *
 * Split out of `utils/WeaponIconGenerator.ts`, which held its whole table in one
 * method in front of the drawing. A registration function rather than a record, so
 * that the move changed nothing about any entry except the map it goes into.
 */

import { WeaponIconConfig } from '../../types/WeaponIcon';

export const registerCuriosities = (into: Map<string, WeaponIconConfig>): void => {
        // === THROWN WEAPONS ===
        into.set('Throwing Knives', {
            name: 'Throwing Knives',
            primaryColor: '#C0C0C0',
            secondaryColor: '#654321',
            accentColor: '#8B4513',
            iconType: 'dagger',
            specialFeatures: ['balanced', 'multiple']
        });

        into.set('Shuriken', {
            name: 'Shuriken',
            primaryColor: '#708090',
            secondaryColor: '#2F2F2F',
            accentColor: '#C0C0C0',
            iconType: 'exotic',
            specialFeatures: ['star', 'ninja', 'sharp']
        });

        into.set('Throwing Axes', {
            name: 'Throwing Axes',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#654321',
            iconType: 'axe',
            specialFeatures: ['balanced', 'spinning']
        });

        into.set('Chakram', {
            name: 'Chakram',
            primaryColor: '#FFD700',
            secondaryColor: '#8B4513',
            accentColor: '#FF6347',
            iconType: 'exotic',
            specialFeatures: ['circular', 'razor', 'returning']
        });

        into.set('Boomerang', {
            name: 'Boomerang',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#D2691E',
            iconType: 'exotic',
            specialFeatures: ['returning', 'curved', 'tribal']
        });

        into.set('Magic-infused Javelins', {
            name: 'Magic-infused Javelins',
            primaryColor: '#9370DB',
            secondaryColor: '#654321',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['magical', 'glowing', 'energy']
        });

        into.set('Exploding Potion', {
            name: 'Exploding Potion',
            primaryColor: '#FF4500',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'exotic',
            specialFeatures: ['explosive', 'alchemical', 'glass']
        });

        // === WHIPS & CHAINS ===
        into.set('Leather Whip', {
            name: 'Leather Whip',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'exotic',
            specialFeatures: ['flexible', 'coiled']
        });

        into.set('Cat-o-Nine-Tails', {
            name: 'Cat-o-Nine-Tails',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#8B0000',
            iconType: 'exotic',
            specialFeatures: ['multiple-tails', 'painful']
        });

        into.set('Chain Whip', {
            name: 'Chain Whip',
            primaryColor: '#708090',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'exotic',
            specialFeatures: ['chain', 'metal', 'flexible']
        });

        into.set('Flaming Whip', {
            name: 'Flaming Whip',
            primaryColor: '#FF4500',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'magical',
            specialFeatures: ['fire', 'burning', 'magical']
        });

        into.set('Spiked Chain', {
            name: 'Spiked Chain',
            primaryColor: '#696969',
            secondaryColor: '#2F2F2F',
            accentColor: '#8B0000',
            iconType: 'exotic',
            specialFeatures: ['spiked', 'heavy', 'brutal']
        });

        into.set('Weighted Chain', {
            name: 'Weighted Chain',
            primaryColor: '#778899',
            secondaryColor: '#2F4F4F',
            accentColor: '#A0A0A0',
            iconType: 'exotic',
            specialFeatures: ['weighted', 'momentum', 'crushing']
        });

        // === CLAWS & GAUNTLETS ===
        into.set('Brass Knuckles', {
            name: 'Brass Knuckles',
            primaryColor: '#DAA520',
            secondaryColor: '#B8860B',
            accentColor: '#FFD700',
            iconType: 'exotic',
            specialFeatures: ['brass', 'knuckles', 'punching']
        });

        into.set('Iron Claws', {
            name: 'Iron Claws',
            primaryColor: '#696969',
            secondaryColor: '#2F2F2F',
            accentColor: '#C0C0C0',
            iconType: 'exotic',
            specialFeatures: ['claws', 'iron', 'sharp']
        });

        into.set('Wolverine Claws', {
            name: 'Wolverine Claws',
            primaryColor: '#C0C0C0',
            secondaryColor: '#696969',
            accentColor: '#FFD700',
            iconType: 'exotic',
            specialFeatures: ['retractable', 'adamantine', 'long']
        });

        into.set('Spiked Gauntlets', {
            name: 'Spiked Gauntlets',
            primaryColor: '#708090',
            secondaryColor: '#2F4F4F',
            accentColor: '#8B0000',
            iconType: 'exotic',
            specialFeatures: ['spiked', 'armored', 'brutal']
        });

        into.set('Razor Claws', {
            name: 'Razor Claws',
            primaryColor: '#F8F8FF',
            secondaryColor: '#C0C0C0',
            accentColor: '#FF69B4',
            iconType: 'exotic',
            specialFeatures: ['razor-sharp', 'precise', 'surgical']
        });

        into.set('Dragon Claws', {
            name: 'Dragon Claws',
            primaryColor: '#8B0000',
            secondaryColor: '#654321',
            accentColor: '#FFD700',
            iconType: 'magical',
            specialFeatures: ['dragon', 'magical', 'fire']
        });

        // === EXOTIC WEAPONS ===
        into.set('Katars', {
            name: 'Katars',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'exotic',
            specialFeatures: ['punch-daggers', 'indian', 'H-shaped']
        });

        into.set('Nunchaku', {
            name: 'Nunchaku',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'exotic',
            specialFeatures: ['two-sticks', 'chain', 'martial-arts']
        });

        into.set('Sai', {
            name: 'Sai',
            primaryColor: '#C0C0C0',
            secondaryColor: '#696969',
            accentColor: '#2F4F4F',
            iconType: 'exotic',
            specialFeatures: ['three-pronged', 'defensive', 'okinawan']
        });

        into.set('Kama', {
            name: 'Kama',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#654321',
            iconType: 'exotic',
            specialFeatures: ['sickle', 'farming', 'curved']
        });

        into.set('Tonfa', {
            name: 'Tonfa',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'exotic',
            specialFeatures: ['baton', 'side-handle', 'defensive']
        });

        into.set('Bolas', {
            name: 'Bolas',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#A0522D',
            iconType: 'exotic',
            specialFeatures: ['weighted-balls', 'rope', 'entangling']
        });

        into.set('Net', {
            name: 'Net',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#DAA520',
            iconType: 'exotic',
            specialFeatures: ['mesh', 'entangling', 'gladiator']
        });

        into.set('Blowgun', {
            name: 'Blowgun',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#228B22',
            iconType: 'exotic',
            specialFeatures: ['tube', 'darts', 'silent']
        });

        into.set('Sling', {
            name: 'Sling',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#A0522D',
            iconType: 'exotic',
            specialFeatures: ['leather', 'stone', 'biblical']
        });

        // === ADDITIONAL MAGICAL WEAPONS ===
        into.set('Flamestrike Sword', {
            name: 'Flamestrike Sword',
            primaryColor: '#FF4500',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'magical',
            specialFeatures: ['fire', 'striking', 'magical']
        });

        into.set('Frostbite Dagger', {
            name: 'Frostbite Dagger',
            primaryColor: '#E0FFFF',
            secondaryColor: '#4682B4',
            accentColor: '#00BFFF',
            iconType: 'magical',
            specialFeatures: ['frost', 'freezing', 'icy']
        });

        into.set('Lightning Staff', {
            name: 'Lightning Staff',
            primaryColor: '#FFFF00',
            secondaryColor: '#4169E1',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['lightning', 'electric', 'stormy']
        });

        into.set('Soul Reaper', {
            name: 'Soul Reaper',
            primaryColor: '#2F2F2F',
            secondaryColor: '#000000',
            accentColor: '#8B0000',
            iconType: 'magical',
            specialFeatures: ['death', 'soul-harvesting', 'grim']
        });

        into.set('Void Blade', {
            name: 'Void Blade',
            primaryColor: '#191970',
            secondaryColor: '#000000',
            accentColor: '#9370DB',
            iconType: 'magical',
            specialFeatures: ['void', 'dark-energy', 'cosmic']
        });

        into.set('Arcane Orb', {
            name: 'Arcane Orb',
            primaryColor: '#9370DB',
            secondaryColor: '#4B0082',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['orb', 'floating', 'arcane']
        });

        into.set('Crystal Wand', {
            name: 'Crystal Wand',
            primaryColor: '#E0FFFF',
            secondaryColor: '#C0C0C0',
            accentColor: '#00BFFF',
            iconType: 'staff',
            specialFeatures: ['crystal', 'wand', 'focusing']
        });

        into.set('Phoenix Feather Bow', {
            name: 'Phoenix Feather Bow',
            primaryColor: '#FF4500',
            secondaryColor: '#FFD700',
            accentColor: '#FF6347',
            iconType: 'magical',
            specialFeatures: ['phoenix', 'feathers', 'rebirth']
        });

        into.set('Dragon Bone Crossbow', {
            name: 'Dragon Bone Crossbow',
            primaryColor: '#F5F5DC',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'magical',
            specialFeatures: ['dragon-bone', 'ancient', 'powerful']
        });

        into.set('Ethereal Blade', {
            name: 'Ethereal Blade',
            primaryColor: '#E6E6FA',
            secondaryColor: '#483D8B',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['ethereal', 'ghostly', 'translucent']
        });

        // === SHIELDS ===
        into.set('Wooden Shield', {
            name: 'Wooden Shield',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'shield',
            specialFeatures: ['wood', 'basic', 'round']
        });

        into.set('Round Shield', {
            name: 'Round Shield',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'shield',
            specialFeatures: ['round', 'metal', 'viking']
        });

        into.set('Kite Shield', {
            name: 'Kite Shield',
            primaryColor: '#696969',
            secondaryColor: '#8B4513',
            accentColor: '#8B0000',
            iconType: 'shield',
            specialFeatures: ['kite-shaped', 'norman', 'tall']
        });

        into.set('Tower Shield', {
            name: 'Tower Shield',
            primaryColor: '#708090',
            secondaryColor: '#2F4F4F',
            accentColor: '#FFD700',
            iconType: 'shield',
            specialFeatures: ['tower', 'massive', 'full-body']
        });

        into.set('Spiked Shield', {
            name: 'Spiked Shield',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#8B0000',
            iconType: 'shield',
            specialFeatures: ['spiked', 'offensive', 'brutal']
        });

        into.set('Reflection Shield', {
            name: 'Reflection Shield',
            primaryColor: '#F8F8FF',
            secondaryColor: '#C0C0C0',
            accentColor: '#00BFFF',
            iconType: 'magical',
            specialFeatures: ['reflective', 'mirror', 'magical']
        });

        into.set('Dragon Scale Shield', {
            name: 'Dragon Scale Shield',
            primaryColor: '#8B0000',
            secondaryColor: '#654321',
            accentColor: '#FFD700',
            iconType: 'magical',
            specialFeatures: ['dragon-scales', 'fire-resistant', 'legendary']
        });

        // === DUAL WEAPONS ===
        into.set('Twin Blades', {
            name: 'Twin Blades',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'sword',
            specialFeatures: ['twin', 'dual-wield', 'matched']
        });

        into.set('Dual Daggers', {
            name: 'Dual Daggers',
            primaryColor: '#DCDCDC',
            secondaryColor: '#654321',
            accentColor: '#8B4513',
            iconType: 'dagger',
            specialFeatures: ['dual', 'assassin', 'quick']
        });

        into.set('Twin Axes', {
            name: 'Twin Axes',
            primaryColor: '#708090',
            secondaryColor: '#8B4513',
            accentColor: '#8B0000',
            iconType: 'axe',
            specialFeatures: ['twin', 'barbarian', 'ferocious']
        });

        into.set('Paired Swords', {
            name: 'Paired Swords',
            primaryColor: '#E6E6FA',
            secondaryColor: '#483D8B',
            accentColor: '#FFD700',
            iconType: 'sword',
            specialFeatures: ['paired', 'elegant', 'balanced']
        });

        into.set('Double Scimitars', {
            name: 'Double Scimitars',
            primaryColor: '#F0F8FF',
            secondaryColor: '#8B4513',
            accentColor: '#FF6347',
            iconType: 'sword',
            specialFeatures: ['curved', 'double', 'eastern']
        });

        // === SIEGE WEAPONS ===
        into.set('Ballista Bolt', {
            name: 'Ballista Bolt',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#C0C0C0',
            iconType: 'spear',
            specialFeatures: ['massive', 'siege', 'piercing']
        });

        into.set('Catapult Stone', {
            name: 'Catapult Stone',
            primaryColor: '#696969',
            secondaryColor: '#2F2F2F',
            accentColor: '#A0A0A0',
            iconType: 'exotic',
            specialFeatures: ['stone', 'heavy', 'crushing']
        });

        into.set('Greek Fire', {
            name: 'Greek Fire',
            primaryColor: '#FF4500',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'exotic',
            specialFeatures: ['fire', 'incendiary', 'ancient']
        });

        into.set('Siege Hammer', {
            name: 'Siege Hammer',
            primaryColor: '#2F4F4F',
            secondaryColor: '#654321',
            accentColor: '#8B0000',
            iconType: 'mace',
            specialFeatures: ['siege', 'massive', 'wall-breaking']
        });

        // === IMPROVISED WEAPONS ===
        into.set('Chair Leg', {
            name: 'Chair Leg',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'mace',
            specialFeatures: ['improvised', 'furniture', 'crude']
        });

        into.set('Broken Bottle', {
            name: 'Broken Bottle',
            primaryColor: '#228B22',
            secondaryColor: '#654321',
            accentColor: '#F0F8FF',
            iconType: 'dagger',
            specialFeatures: ['glass', 'jagged', 'desperate']
        });

        into.set('Frying Pan', {
            name: 'Frying Pan',
            primaryColor: '#2F2F2F',
            secondaryColor: '#654321',
            accentColor: '#C0C0C0',
            iconType: 'mace',
            specialFeatures: ['kitchen', 'flat', 'bonking']
        });

        into.set('Pitchfork', {
            name: 'Pitchfork',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#654321',
            iconType: 'spear',
            specialFeatures: ['farming', 'tines', 'mob']
        });

        into.set('Shovel', {
            name: 'Shovel',
            primaryColor: '#696969',
            secondaryColor: '#8B4513',
            accentColor: '#654321',
            iconType: 'mace',
            specialFeatures: ['digging', 'utility', 'blunt']
        });

        into.set('Crowbar', {
            name: 'Crowbar',
            primaryColor: '#2F2F2F',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'mace',
            specialFeatures: ['lever', 'prying', 'industrial']
        });

        // Continue with other weapon categories...
};
