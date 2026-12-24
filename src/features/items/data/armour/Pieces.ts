/**
 * Limb armour and the specialised suits.
 *
 * Bracers, greaves, and the full harnesses that count as all of it at once.
 *
 * Split out of `utils/ArmorIconGenerator.ts`, which held its whole table in one
 * method in front of the drawing. A registration function rather than a record, so
 * that the move changed nothing about any entry except the map it goes into.
 */

import { ArmorIconConfig } from '../../types/ArmorIcon';

export const registerPieces = (into: Map<string, ArmorIconConfig>): void => {
        // === LIMB ARMOR ===
        // Arm Protection
        into.set('Bracers', {
            name: 'Bracers',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['forearm', 'simple', 'strapped']
        });

        into.set('Vambraces', {
            name: 'Vambraces',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['forearm', 'plate', 'articulated']
        });

        into.set('Rerebraces', {
            name: 'Rerebraces',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'limb-armor',
            specialFeatures: ['upper-arm', 'plate', 'shoulder-connection']
        });

        into.set('Couters', {
            name: 'Couters',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['elbow', 'articulated', 'joint-protection']
        });

        into.set('Gauntlets', {
            name: 'Gauntlets',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['hands', 'fingers', 'articulated']
        });

        into.set('Mitten Gauntlets', {
            name: 'Mitten Gauntlets',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['hands', 'mitten', 'simple']
        });

        into.set('Fingered Gauntlets', {
            name: 'Fingered Gauntlets',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'limb-armor',
            specialFeatures: ['hands', 'individual-fingers', 'complex']
        });

        // Leg Protection
        into.set('Greaves', {
            name: 'Greaves',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['shin', 'front-protection', 'strapped']
        });

        into.set('Schynbalds', {
            name: 'Schynbalds',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['shin', 'plate', 'knee-connection']
        });

        into.set('Cuisses', {
            name: 'Cuisses',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'limb-armor',
            specialFeatures: ['thigh', 'plate', 'upper-leg']
        });

        into.set('Poleyns', {
            name: 'Poleyns',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['knee', 'articulated', 'joint-protection']
        });

        into.set('Sabatons', {
            name: 'Sabatons',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['feet', 'articulated', 'toe-protection']
        });

        into.set('Sollerets', {
            name: 'Sollerets',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'limb-armor',
            specialFeatures: ['feet', 'pointed', 'fashionable']
        });

        // Shoulder Protection
        into.set('Spaulders', {
            name: 'Spaulders',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['shoulder', 'plate', 'asymmetric']
        });

        into.set('Pauldrons', {
            name: 'Pauldrons',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'limb-armor',
            specialFeatures: ['shoulder', 'large', 'comprehensive']
        });

        into.set('Besagews', {
            name: 'Besagews',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'limb-armor',
            specialFeatures: ['armpit', 'disc', 'gap-protection']
        });

        // === SPECIALIZED ARMOR ===
        // Cultural/Regional Styles
        into.set('Samurai Armor', {
            name: 'Samurai Armor',
            primaryColor: '#8B0000',
            secondaryColor: '#FFD700',
            accentColor: '#000000',
            iconType: 'full-suit',
            specialFeatures: ['japanese', 'lamellar', 'ceremonial']
        });

        into.set('Roman Lorica', {
            name: 'Roman Lorica',
            primaryColor: '#B8860B',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'body-armor',
            specialFeatures: ['roman', 'segmented', 'bronze']
        });

        into.set('Greek Hoplite Armor', {
            name: 'Greek Hoplite Armor',
            primaryColor: '#CD853F',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'body-armor',
            specialFeatures: ['greek', 'bronze', 'cuirass']
        });

        into.set('Viking Byrnie', {
            name: 'Viking Byrnie',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['viking', 'mail-shirt', 'nordic']
        });

        into.set('Celtic Armor', {
            name: 'Celtic Armor',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#FFD700',
            iconType: 'body-armor',
            specialFeatures: ['celtic', 'decorated', 'tribal']
        });

        into.set('Mongol Armor', {
            name: 'Mongol Armor',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#DAA520',
            iconType: 'body-armor',
            specialFeatures: ['mongol', 'scale', 'horseback']
        });

        into.set('Arabian Mail', {
            name: 'Arabian Mail',
            primaryColor: '#708090',
            secondaryColor: '#DAA520',
            accentColor: '#FFD700',
            iconType: 'body-armor',
            specialFeatures: ['arabian', 'ornate', 'desert']
        });

        into.set('Byzantine Cataphract', {
            name: 'Byzantine Cataphract',
            primaryColor: '#8B0000',
            secondaryColor: '#FFD700',
            accentColor: '#C0C0C0',
            iconType: 'full-suit',
            specialFeatures: ['byzantine', 'heavy-cavalry', 'imperial']
        });

        // Magical/Fantasy Armor
        into.set('Elf-woven Chain Shirt', {
            name: 'Elf-woven Chain Shirt',
            primaryColor: '#C0C0C0',
            secondaryColor: '#98FB98',
            accentColor: '#90EE90',
            iconType: 'body-armor',
            specialFeatures: ['elven', 'magical', 'lightweight', 'glowing']
        });

        into.set('Dwarf-forged Plate', {
            name: 'Dwarf-forged Plate',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#DAA520',
            iconType: 'body-armor',
            specialFeatures: ['dwarven', 'heavy', 'runic', 'masterwork']
        });

        into.set('Wyrm-scale Mail', {
            name: 'Wyrm-scale Mail',
            primaryColor: '#8B0000',
            secondaryColor: '#FFD700',
            accentColor: '#FF4500',
            iconType: 'body-armor',
            specialFeatures: ['dragon-scale', 'magical', 'fire-resistant']
        });

        into.set('Skysteel Shirt', {
            name: 'Skysteel Shirt',
            primaryColor: '#E6E6FA',
            secondaryColor: '#C0C0C0',
            accentColor: '#98FB98',
            iconType: 'body-armor',
            specialFeatures: ['skysteel', 'lightweight', 'magical', 'precious']
        });

        into.set('Warded Robes', {
            name: 'Warded Robes',
            primaryColor: '#4B0082',
            secondaryColor: '#8A2BE2',
            accentColor: '#FFD700',
            iconType: 'body-armor',
            specialFeatures: ['robes', 'magical', 'enchanted', 'mystical']
        });

        into.set('Bark Armor', {
            name: 'Bark Armor',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#90EE90',
            iconType: 'body-armor',
            specialFeatures: ['natural', 'druidic', 'organic', 'living']
        });

        into.set('Crystal Armor', {
            name: 'Crystal Armor',
            primaryColor: '#E0E0E0',
            secondaryColor: '#87CEEB',
            accentColor: '#00BFFF',
            iconType: 'body-armor',
            specialFeatures: ['crystal', 'magical', 'translucent', 'energy']
        });

        into.set('Shadow Cloak', {
            name: 'Shadow Cloak',
            primaryColor: '#2F2F2F',
            secondaryColor: '#1C1C1C',
            accentColor: '#8B008B',
            iconType: 'body-armor',
            specialFeatures: ['shadow', 'stealth', 'darkness', 'concealment']
        });

        // Ceremonial/Special Purpose
        into.set('Parade Armor', {
            name: 'Parade Armor',
            primaryColor: '#FFD700',
            secondaryColor: '#8B0000',
            accentColor: '#C0C0C0',
            iconType: 'full-suit',
            specialFeatures: ['ceremonial', 'ornate', 'decorative', 'gilded']
        });

        into.set('Jousting Armor', {
            name: 'Jousting Armor',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#8B0000',
            iconType: 'full-suit',
            specialFeatures: ['jousting', 'heavy', 'tournament', 'asymmetric']
        });

        into.set('Ceremonial Robes', {
            name: 'Ceremonial Robes',
            primaryColor: '#8B0000',
            secondaryColor: '#FFD700',
            accentColor: '#FFFFFF',
            iconType: 'body-armor',
            specialFeatures: ['ceremonial', 'flowing', 'embroidered', 'formal']
        });

        into.set('Gladiator Armor', {
            name: 'Gladiator Armor',
            primaryColor: '#8B4513',
            secondaryColor: '#CD853F',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['gladiator', 'minimal', 'arena', 'showmanship']
        });

        into.set('Dress Uniform', {
            name: 'Dress Uniform',
            primaryColor: '#000080',
            secondaryColor: '#FFD700',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['military', 'formal', 'decorated', 'officer']
        });

        // Modern/Futuristic Armor
        into.set('Ballistic Vest', {
            name: 'Ballistic Vest',
            primaryColor: '#2F4F4F',
            secondaryColor: '#696969',
            accentColor: '#FFFF00',
            iconType: 'body-armor',
            specialFeatures: ['modern', 'bulletproof', 'tactical', 'lightweight']
        });

        into.set('Tactical Armor', {
            name: 'Tactical Armor',
            primaryColor: '#556B2F',
            secondaryColor: '#2F4F4F',
            accentColor: '#FFFF00',
            iconType: 'body-armor',
            specialFeatures: ['tactical', 'modular', 'modern', 'military']
        });

        into.set('Power Armor', {
            name: 'Power Armor',
            primaryColor: '#2F2F2F',
            secondaryColor: '#FF4500',
            accentColor: '#00BFFF',
            iconType: 'full-suit',
            specialFeatures: ['powered', 'futuristic', 'technological', 'enhanced']
        });

        into.set('Energy Shield', {
            name: 'Energy Shield',
            primaryColor: '#00BFFF',
            secondaryColor: '#87CEEB',
            accentColor: '#FFFFFF',
            iconType: 'shield',
            specialFeatures: ['energy', 'technological', 'glowing', 'translucent']
        });
};
