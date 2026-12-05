import { CharacterClass } from '../types/Character';

export const CLASSES: CharacterClass[] = [
    {
        id: 'fighter',
        name: 'Fighter',
        description: 'Masters of combat, fighters excel in all forms of warfare.',
        primaryAttribute: 'strength',
        startingEquipment: ['longsword', 'shield', 'chainmail', 'helmet', 'backpack', 'rations', 'waterskin'],
        classAbilities: ['Second Wind', 'Action Surge', 'Fighting Style'],
        hitDieType: 10
    },
    {
        id: 'rogue',
        name: 'Rogue',
        description: 'Sneaky and skilled, rogues excel at stealth and precision strikes.',
        primaryAttribute: 'dexterity',
        startingEquipment: ['shortsword', 'dagger', 'leather_armor', 'thieves_tools', 'dark_cloak', 'backpack', 'rope'],
        classAbilities: ['Sneak Attack', 'Thieves Cant', 'Cunning Action'],
        hitDieType: 8
    },
    {
        id: 'wizard',
        name: 'Wizard',
        description: 'Scholars of magic who cast spells through study and preparation.',
        primaryAttribute: 'knowledge',
        startingEquipment: ['quarterstaff', 'spellbook', 'robes', 'wizard_hat', 'component_pouch', 'ink_and_quill', 'backpack'],
        classAbilities: ['Spellcasting', 'Arcane Recovery', 'Ritual Casting'],
        hitDieType: 6,
        startingSpells: ['fire_bolt', 'arcane_dart', 'shock_lance']
    },
    {
        id: 'cleric',
        name: 'Cleric',
        description: 'Divine spellcasters who channel the power of their deity.',
        primaryAttribute: 'intuition',
        startingEquipment: ['mace', 'shield', 'chainmail', 'holy_symbol', 'bandages', 'backpack', 'rations'],
        classAbilities: ['Spellcasting', 'Divine Domain', 'Channel Divinity'],
        hitDieType: 8,
        startingSpells: ['guiding_light', 'cure_wounds', 'bless']
    },
    {
        id: 'ranger',
        name: 'Ranger',
        description: 'Skilled hunters and trackers who protect the wilderness.',
        primaryAttribute: 'dexterity',
        startingEquipment: ['longbow', 'shortsword', 'studded_leather', 'arrows', 'rope', 'backpack', 'rations'],
        classAbilities: ['Favored Enemy', 'Natural Explorer', 'Spellcasting'],
        hitDieType: 10,
        startingSpells: ['guiding_light']
    },
    {
        id: 'barbarian',
        name: 'Barbarian',
        description: 'Fierce warriors who fight with primal fury and rage.',
        primaryAttribute: 'strength',
        startingEquipment: ['battleaxe', 'handaxe', 'leather_armor', 'backpack', 'rations', 'rope'],
        classAbilities: ['Rage', 'Unarmored Defense', 'Reckless Attack'],
        hitDieType: 12
    },
    {
        id: 'bard',
        name: 'Bard',
        description: 'Charismatic performers who weave magic through music and words.',
        primaryAttribute: 'charisma',
        startingEquipment: ['lute', 'shortsword', 'fine_clothes', 'leather_armor', 'backpack', 'dice_set'],
        classAbilities: ['Spellcasting', 'Bardic Inspiration', 'Jack of All Trades'],
        hitDieType: 8,
        startingSpells: ['guiding_light', 'bless']
    },
    {
        id: 'paladin',
        name: 'Paladin',
        description: 'Holy warriors who fight for justice and righteousness.',
        primaryAttribute: 'strength',
        startingEquipment: ['longsword', 'shield', 'chainmail', 'holy_symbol', 'bandages', 'backpack'],
        classAbilities: ['Divine Sense', 'Lay on Hands', 'Divine Smite'],
        hitDieType: 10,
        startingSpells: ['guiding_light', 'searing_word']
    },
    {
        id: 'warlock',
        name: 'Warlock',
        description: 'Spellcasters who gain power through pacts with otherworldly beings.',
        primaryAttribute: 'charisma',
        startingEquipment: ['eldritch_flame', 'spellbook', 'dagger', 'component_pouch', 'leather_armor', 'backpack'],
        classAbilities: ['Otherworldly Patron', 'Pact Magic', 'Eldritch Invocations'],
        hitDieType: 8,
        startingSpells: ['shadow_bolt', 'frost_touch', 'sap_strength']
    },
    {
        id: 'sorcerer',
        name: 'Sorcerer',
        description: 'Natural spellcasters who channel raw magical energy.',
        primaryAttribute: 'charisma',
        startingEquipment: ['dagger', 'component_pouch', 'robes', 'backpack', 'spellbook'],
        classAbilities: ['Spellcasting', 'Sorcerous Origin', 'Metamagic'],
        hitDieType: 6,
        startingSpells: ['fire_bolt', 'frost_touch', 'thunderclap']
    },
    {
        id: 'monk',
        name: 'Monk',
        description: 'Disciplined fighters who use martial arts and inner power.',
        primaryAttribute: 'dexterity',
        startingEquipment: ['quarterstaff', 'dart', 'simple_weapon', 'explorer_pack', 'monk_headband'],
        classAbilities: ['Martial Arts', 'Ki', 'Unarmored Defense'],
        hitDieType: 8
    },
    {
        id: 'druid',
        name: 'Druid',
        description: 'Nature-focused spellcasters who can shapeshift into animals.',
        primaryAttribute: 'intuition',
        startingEquipment: ['druid_staff', 'scimitar', 'shield', 'leather_armor', 'druidcraft_focus', 'leaf_crown'],
        classAbilities: ['Spellcasting', 'Wild Shape', 'Natural Recovery'],
        hitDieType: 8,
        startingSpells: ['frost_touch', 'web', 'cure_wounds']
    }
];
