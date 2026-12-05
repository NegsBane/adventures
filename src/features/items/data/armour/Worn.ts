/**
 * Shields, headgear and body armour.
 *
 * The three slots a piece is most likely to go in.
 *
 * Split out of `utils/ArmorIconGenerator.ts`, which held its whole table in one
 * method in front of the drawing. A registration function rather than a record, so
 * that the move changed nothing about any entry except the map it goes into.
 */

import { ArmorIconConfig } from '../../types/ArmorIcon';

export const registerWorn = (into: Map<string, ArmorIconConfig>): void => {
        // === SHIELDS ===
        into.set('Buckler', {
            name: 'Buckler',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#FFD700',
            iconType: 'shield',
            specialFeatures: ['small', 'round', 'fist-held']
        });

        into.set('Round Shield', {
            name: 'Round Shield',
            primaryColor: '#A0522D',
            secondaryColor: '#654321',
            accentColor: '#C0C0C0',
            iconType: 'shield',
            specialFeatures: ['viking', 'round', 'boss']
        });

        into.set('Heater Shield', {
            name: 'Heater Shield',
            primaryColor: '#8B0000',
            secondaryColor: '#FFD700',
            accentColor: '#C0C0C0',
            iconType: 'shield',
            specialFeatures: ['triangular', 'knight', 'heraldic']
        });

        into.set('Kite Shield', {
            name: 'Kite Shield',
            primaryColor: '#2F4F4F',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'shield',
            specialFeatures: ['elongated', 'cavalry', 'norman']
        });

        into.set('Tower Shield', {
            name: 'Tower Shield',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'shield',
            specialFeatures: ['large', 'rectangular', 'full-body']
        });

        into.set('Pavise', {
            name: 'Pavise',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'shield',
            specialFeatures: ['large', 'crossbow', 'standing']
        });

        into.set('Scutum', {
            name: 'Scutum',
            primaryColor: '#8B0000',
            secondaryColor: '#FFD700',
            accentColor: '#C0C0C0',
            iconType: 'shield',
            specialFeatures: ['roman', 'curved', 'rectangular']
        });

        into.set('Targe', {
            name: 'Targe',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'shield',
            specialFeatures: ['scottish', 'round', 'studded']
        });

        into.set('Aspis', {
            name: 'Aspis',
            primaryColor: '#B8860B',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'shield',
            specialFeatures: ['greek', 'bronze', 'hoplon']
        });

        into.set('Hoplon', {
            name: 'Hoplon',
            primaryColor: '#CD853F',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'shield',
            specialFeatures: ['greek', 'heavy', 'bronze']
        });

        into.set('Adarga', {
            name: 'Adarga',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#DAA520',
            iconType: 'shield',
            specialFeatures: ['moorish', 'oval', 'leather']
        });

        into.set('Riot Shield', {
            name: 'Riot Shield',
            primaryColor: '#2F2F2F',
            secondaryColor: '#696969',
            accentColor: '#FFFF00',
            iconType: 'shield',
            specialFeatures: ['modern', 'transparent', 'tactical']
        });

        // Shield Construction Types
        into.set('Wooden Shield', {
            name: 'Wooden Shield',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'shield',
            specialFeatures: ['wood', 'basic', 'reinforced']
        });

        into.set('Wicker Shield', {
            name: 'Wicker Shield',
            primaryColor: '#DEB887',
            secondaryColor: '#D2691E',
            accentColor: '#F4A460',
            iconType: 'shield',
            specialFeatures: ['wicker', 'light', 'tribal']
        });

        into.set('Rawhide Shield', {
            name: 'Rawhide Shield',
            primaryColor: '#F4A460',
            secondaryColor: '#D2691E',
            accentColor: '#8B4513',
            iconType: 'shield',
            specialFeatures: ['rawhide', 'nomadic', 'stretched']
        });

        into.set('Steel-plated Shield', {
            name: 'Steel-plated Shield',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'shield',
            specialFeatures: ['steel', 'plated', 'reinforced']
        });

        into.set('Iron-rimmed Shield', {
            name: 'Iron-rimmed Shield',
            primaryColor: '#8B4513',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'shield',
            specialFeatures: ['iron-rim', 'reinforced', 'durable']
        });

        into.set('Bronze Shield', {
            name: 'Bronze Shield',
            primaryColor: '#CD853F',
            secondaryColor: '#B8860B',
            accentColor: '#FFD700',
            iconType: 'shield',
            specialFeatures: ['bronze', 'ancient', 'patina']
        });

        into.set('Spiked Shield', {
            name: 'Spiked Shield',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'shield',
            specialFeatures: ['spiked', 'offensive', 'brutal']
        });

        into.set('Reinforced Shield', {
            name: 'Reinforced Shield',
            primaryColor: '#8B4513',
            secondaryColor: '#696969',
            accentColor: '#FFD700',
            iconType: 'shield',
            specialFeatures: ['boss', 'reinforced', 'center-dome']
        });

        // === HEADGEAR ===
        // Light Helmets
        into.set('Cap', {
            name: 'Cap',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'helmet',
            specialFeatures: ['padded', 'light', 'basic']
        });

        into.set('Coif', {
            name: 'Coif',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'helmet',
            specialFeatures: ['chainmail', 'hood', 'flexible']
        });

        into.set('Skullcap', {
            name: 'Skullcap',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'helmet',
            specialFeatures: ['metal', 'basic', 'simple']
        });

        into.set('Kettle Hat', {
            name: 'Kettle Hat',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'helmet',
            specialFeatures: ['wide-brim', 'infantry', 'practical']
        });

        into.set('Open-face Helm', {
            name: 'Open-face Helm',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'helmet',
            specialFeatures: ['open-face', 'minimal', 'visibility']
        });

        // Medium Helmets
        into.set('Nasal Helm', {
            name: 'Nasal Helm',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'helmet',
            specialFeatures: ['nasal-guard', 'norman', 'nose-protection']
        });

        into.set('Spangenhelm', {
            name: 'Spangenhelm',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#FFD700',
            iconType: 'helmet',
            specialFeatures: ['banded', 'segmented', 'early-medieval']
        });

        into.set('Sallet', {
            name: 'Sallet',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#8B0000',
            iconType: 'helmet',
            specialFeatures: ['sloped', 'neck-protection', 'renaissance']
        });

        into.set('Bascinet', {
            name: 'Bascinet',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#FFD700',
            iconType: 'helmet',
            specialFeatures: ['pointed', 'visor', 'medieval']
        });

        into.set('Barbute', {
            name: 'Barbute',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#8B0000',
            iconType: 'helmet',
            specialFeatures: ['t-shaped', 'italian', 'classical']
        });

        into.set('Morion', {
            name: 'Morion',
            primaryColor: '#708090',
            secondaryColor: '#2F4F4F',
            accentColor: '#FFD700',
            iconType: 'helmet',
            specialFeatures: ['crested', 'renaissance', 'conquistador']
        });

        into.set('Burgonet', {
            name: 'Burgonet',
            primaryColor: '#C0C0C0',
            secondaryColor: '#FFD700',
            accentColor: '#8B0000',
            iconType: 'helmet',
            specialFeatures: ['ornate', 'cavalry', 'decorated']
        });

        // Heavy Helmets
        into.set('Great Helm', {
            name: 'Great Helm',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#FFD700',
            iconType: 'helmet',
            specialFeatures: ['cylindrical', 'crusader', 'full-face']
        });

        into.set('Barrel Helm', {
            name: 'Barrel Helm',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'helmet',
            specialFeatures: ['barrel-shaped', 'enclosed', 'heavy']
        });

        into.set('Armet', {
            name: 'Armet',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'helmet',
            specialFeatures: ['close-fitting', 'articulated', 'advanced']
        });

        into.set('Close Helm', {
            name: 'Close Helm',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#FFD700',
            iconType: 'helmet',
            specialFeatures: ['enclosed', 'visor', 'knightly']
        });

        into.set('Hounskull', {
            name: 'Hounskull',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'helmet',
            specialFeatures: ['pointed-visor', 'pig-faced', 'deflecting']
        });

        into.set('Pig-faced Bascinet', {
            name: 'Pig-faced Bascinet',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#8B0000',
            iconType: 'helmet',
            specialFeatures: ['pig-faced', 'pointed', 'medieval']
        });

        into.set('Visored Helm', {
            name: 'Visored Helm',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'helmet',
            specialFeatures: ['lifting-visor', 'hinged', 'practical']
        });

        // === BODY ARMOR ===
        // Light Body Armor
        into.set('Padded Armor', {
            name: 'Padded Armor',
            primaryColor: '#DEB887',
            secondaryColor: '#D2B48C',
            accentColor: '#8B4513',
            iconType: 'body-armor',
            specialFeatures: ['padded', 'soft', 'basic']
        });

        into.set('Leather Armor', {
            name: 'Leather Armor',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'body-armor',
            specialFeatures: ['leather', 'flexible', 'light']
        });

        into.set('Studded Leather', {
            name: 'Studded Leather',
            primaryColor: '#654321',
            secondaryColor: '#8B4513',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['studded', 'reinforced', 'metal-studs']
        });

        into.set('Hide Armor', {
            name: 'Hide Armor',
            primaryColor: '#A0522D',
            secondaryColor: '#8B4513',
            accentColor: '#654321',
            iconType: 'body-armor',
            specialFeatures: ['hide', 'barbarian', 'thick']
        });

        into.set('Jack of Plates', {
            name: 'Jack of Plates',
            primaryColor: '#8B4513',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['plates', 'fabric-covered', 'transitional']
        });

        // Medium Body Armor
        into.set('Chain Shirt', {
            name: 'Chain Shirt',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['chainmail', 'flexible', 'partial']
        });

        into.set('Scale Mail', {
            name: 'Scale Mail',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['scales', 'overlapping', 'flexible']
        });

        into.set('Chainmail', {
            name: 'Chainmail',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['chainmail', 'interlocked', 'medieval']
        });

        into.set('Brigandine', {
            name: 'Brigandine',
            primaryColor: '#8B4513',
            secondaryColor: '#696969',
            accentColor: '#FFD700',
            iconType: 'body-armor',
            specialFeatures: ['plates', 'riveted', 'fabric-covered']
        });

        into.set('Coat of Plates', {
            name: 'Coat of Plates',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['plates', 'strapped', 'transitional']
        });

        into.set('Lamellar', {
            name: 'Lamellar',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#FFD700',
            iconType: 'body-armor',
            specialFeatures: ['scales', 'laced', 'eastern']
        });

        into.set('Ring Mail', {
            name: 'Ring Mail',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['rings', 'sewn', 'basic']
        });

        // Heavy Body Armor
        into.set('Splint Mail', {
            name: 'Splint Mail',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['splints', 'vertical-plates', 'reinforced']
        });

        into.set('Banded Mail', {
            name: 'Banded Mail',
            primaryColor: '#708090',
            secondaryColor: '#696969',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['bands', 'horizontal-plates', 'layered']
        });

        into.set('Breastplate', {
            name: 'Breastplate',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'body-armor',
            specialFeatures: ['chest-piece', 'solid', 'front-protection']
        });

        into.set('Half Plate', {
            name: 'Half Plate',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'body-armor',
            specialFeatures: ['partial-plate', 'chest-back', 'articulated']
        });

        into.set('Plate Mail', {
            name: 'Plate Mail',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'body-armor',
            specialFeatures: ['full-plates', 'articulated', 'complete']
        });

        into.set('Field Plate', {
            name: 'Field Plate',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'body-armor',
            specialFeatures: ['battlefield', 'functional', 'practical']
        });

        into.set('Full Plate', {
            name: 'Full Plate',
            primaryColor: '#C0C0C0',
            secondaryColor: '#708090',
            accentColor: '#FFD700',
            iconType: 'full-suit',
            specialFeatures: ['complete-coverage', 'articulated', 'masterwork']
        });
};
