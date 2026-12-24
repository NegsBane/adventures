import { CharacterClass } from '../types/Character';

export const CLASSES: CharacterClass[] = [
    {
        id: 'fighter',
        name: 'Fighter',
        description: 'Masters of combat, fighters excel in all forms of warfare.',
        primaryAttribute: 'strength',
        startingEquipment: ['longsword', 'shield', 'chainmail', 'helmet', 'backpack', 'rations', 'waterskin'],
        classAbilities: ['Weapon Drill', 'Hold the Line', 'Old Campaigner'],
        hitDieType: 10
    },
    {
        id: 'rogue',
        name: 'Rogue',
        description: 'Sneaky and skilled, rogues excel at stealth and precision strikes.',
        primaryAttribute: 'dexterity',
        startingEquipment: ['shortsword', 'dagger', 'leather_armor', 'thieves_tools', 'dark_cloak', 'backpack', 'rope'],
        classAbilities: ['Unseen Blade', 'Back-alley Talk', 'Quick Exit'],
        hitDieType: 8
    },
    {
        id: 'wizard',
        name: 'Wizard',
        description: 'Scholars of magic who cast spells through study and preparation.',
        primaryAttribute: 'knowledge',
        startingEquipment: ['quarterstaff', 'spellbook', 'robes', 'wizard_hat', 'component_pouch', 'ink_and_quill', 'backpack'],
        classAbilities: ['Book Magic', 'Long Study', 'Careful Notes'],
        hitDieType: 6,
        startingSpells: ['flame_dart', 'arcane_dart', 'shock_lance']
    },
    {
        id: 'cleric',
        name: 'Cleric',
        description: 'Divine spellcasters who channel the power of their deity.',
        primaryAttribute: 'intuition',
        startingEquipment: ['mace', 'shield', 'chainmail', 'holy_symbol', 'bandages', 'backpack', 'rations'],
        classAbilities: ['Temple Magic', 'Sworn Service', 'Answered Prayer'],
        hitDieType: 8,
        startingSpells: ['guiding_light', 'mending_touch', 'bless']
    },
    {
        id: 'ranger',
        name: 'Ranger',
        description: 'Skilled hunters and trackers who protect the wilderness.',
        primaryAttribute: 'dexterity',
        startingEquipment: ['longbow', 'shortsword', 'studded_leather', 'arrows', 'rope', 'backpack', 'rations'],
        classAbilities: ['Patient Hunter', 'Reads the Ground', 'Hedge Magic'],
        hitDieType: 10,
        startingSpells: ['guiding_light']
    },
    {
        id: 'barbarian',
        name: 'Barbarian',
        description: 'Fierce warriors who fight with primal fury and rage.',
        primaryAttribute: 'strength',
        startingEquipment: ['battleaxe', 'handaxe', 'leather_armor', 'backpack', 'rations', 'rope'],
        classAbilities: ['Red Temper', 'Weathered Skin', 'No Half Measures'],
        hitDieType: 12
    },
    {
        id: 'bard',
        name: 'Bard',
        description: 'Charismatic performers who weave magic through music and words.',
        primaryAttribute: 'charisma',
        startingEquipment: ['lute', 'shortsword', 'fine_clothes', 'leather_armor', 'backpack', 'dice_set'],
        classAbilities: ['Song Magic', 'Rousing Verse', 'A Little of Everything'],
        hitDieType: 8,
        startingSpells: ['guiding_light', 'bless']
    },
    {
        id: 'paladin',
        name: 'Paladin',
        description: 'Holy warriors who fight for justice and righteousness.',
        primaryAttribute: 'strength',
        startingEquipment: ['longsword', 'shield', 'chainmail', 'holy_symbol', 'bandages', 'backpack'],
        classAbilities: ['Sworn Oath', 'Healing Hands', 'Bright Steel'],
        hitDieType: 10,
        startingSpells: ['guiding_light', 'searing_word']
    },
    {
        id: 'warlock',
        name: 'Warlock',
        description: 'Spellcasters who bargained for their power, and are still paying for it.',
        primaryAttribute: 'charisma',
        startingEquipment: ['witch_flame', 'spellbook', 'dagger', 'component_pouch', 'leather_armor', 'backpack'],
        classAbilities: ['Signed Bargain', 'Borrowed Magic', 'Whispered Favours'],
        hitDieType: 8,
        startingSpells: ['shadow_bolt', 'frost_touch', 'sap_strength']
    },
    {
        id: 'sorcerer',
        name: 'Sorcerer',
        description: 'Natural spellcasters who channel raw magical energy.',
        primaryAttribute: 'charisma',
        startingEquipment: ['dagger', 'component_pouch', 'robes', 'backpack', 'spellbook'],
        classAbilities: ['Inborn Magic', 'Strange Birth', 'Bent Spells'],
        hitDieType: 6,
        startingSpells: ['flame_dart', 'frost_touch', 'concussion']
    },
    {
        id: 'monk',
        name: 'Monk',
        description: 'Disciplined fighters who use martial arts and inner power.',
        primaryAttribute: 'dexterity',
        startingEquipment: ['quarterstaff', 'dart', 'simple_weapon', 'travel_pack', 'monk_headband'],
        classAbilities: ['Open-hand Forms', 'Steady Breath', 'Nothing to Grab'],
        hitDieType: 8
    },
    {
        id: 'druid',
        name: 'Druid',
        description: 'Keepers of grove and weather, whose magic is borrowed from growing things.',
        primaryAttribute: 'intuition',
        startingEquipment: ['druid_staff', 'scimitar', 'shield', 'leather_armor', 'druid_focus', 'leaf_crown'],
        classAbilities: ['Grove Magic', 'Speaks to Beasts', 'Season Lore'],
        hitDieType: 8,
        startingSpells: ['frost_touch', 'web', 'mending_touch']
    }
];
