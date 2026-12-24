import { Profession } from '../types/Character';

export const PROFESSIONS: Profession[] = [
    {
        id: 'blacksmith',
        name: 'Blacksmith',
        description: 'Master of metalworking and weapon crafting.',
        startingEquipment: ['smithing_hammer', 'tongs', 'anvil', 'whetstone', 'apron'],
        startingGold: 100,
        proficiencies: ['Smith Tools', 'Heavy Armor Repair', 'Weapon Crafting']
    },
    {
        id: 'merchant',
        name: 'Merchant',
        description: 'Skilled trader with knowledge of commerce and negotiation.',
        startingEquipment: ['fine_clothes', 'ledger', 'signet_ring', 'coin_pouch', 'backpack'],
        startingGold: 200,
        proficiencies: ['Persuasion', 'Insight', 'Currency Exchange']
    },
    {
        id: 'scholar',
        name: 'Scholar',
        description: 'Learned individual with extensive knowledge of history and lore.',
        startingEquipment: ['books', 'ink_and_quill', 'parchment', 'magnifying_glass', 'robes'],
        startingGold: 75,
        proficiencies: ['Research', 'Ancient Languages', 'Arcane Knowledge']
    },
    {
        id: 'soldier',
        name: 'Soldier',
        description: 'Trained warrior with military experience and discipline.',
        startingEquipment: ['military_uniform', 'rank_insignia', 'dice_set', 'whetstone', 'rations'],
        startingGold: 80,
        proficiencies: ['Military Tactics', 'Land Vehicles', 'Formation Fighting']
    },
    {
        id: 'thief',
        name: 'Thief',
        description: 'Former criminal with skills in stealth and larceny.',
        startingEquipment: ['thieves_tools', 'crowbar', 'dark_cloak', 'small_knife', 'rope'],
        startingGold: 50,
        proficiencies: ['Stealth', 'Sleight of Hand', 'Lock Picking']
    },
    {
        id: 'healer',
        name: 'Healer',
        description: 'Medical practitioner skilled in treating wounds and ailments.',
        startingEquipment: ['healers_kit', 'bandages', 'herbs', 'medical_bag', 'robes'],
        startingGold: 90,
        proficiencies: ['Medicine', 'Herbalism', 'Disease Identification']
    },
    {
        id: 'hunter',
        name: 'Hunter',
        description: 'Skilled tracker and wilderness survivor.',
        startingEquipment: ['hunting_bow', 'hunting_knife', 'rope', 'survival_kit'],
        startingGold: 60,
        proficiencies: ['Survival', 'Animal Handling', 'Tracking']
    },
    {
        id: 'entertainer',
        name: 'Entertainer',
        description: 'Performer who brings joy through music, dance, or storytelling.',
        startingEquipment: ['musical_instrument', 'costume', 'makeup_kit', 'performance_props'],
        startingGold: 70,
        proficiencies: ['Performance', 'Acrobatics', 'Crowd Reading']
    },
    {
        id: 'sailor',
        name: 'Sailor',
        description: 'Experienced mariner who knows ships and the sea.',
        startingEquipment: ['navigation_tools', 'rope', 'fishing_tackle', 'waterproof_cloak'],
        startingGold: 65,
        proficiencies: ['Water Vehicles', 'Swimming', 'Weather Prediction']
    },
    {
        id: 'farmer',
        name: 'Farmer',
        description: 'Hardy worker of the land with knowledge of crops and animals.',
        startingEquipment: ['farming_tools', 'seeds', 'work_clothes', 'simple_weapon'],
        startingGold: 40,
        proficiencies: ['Animal Handling', 'Nature', 'Weather Knowledge']
    },
    {
        id: 'artisan',
        name: 'Artisan',
        description: 'Skilled craftsperson specializing in fine goods and artwork.',
        startingEquipment: ['artisan_tools', 'raw_materials', 'finished_goods', 'apron'],
        startingGold: 85,
        proficiencies: ['Crafting', 'Art History', 'Quality Assessment']
    },
    {
        id: 'innkeeper',
        name: 'Innkeeper',
        description: 'Hospitality expert who knows how to manage people and resources.',
        startingEquipment: ['ledger', 'keys', 'fine_wine', 'cooking_utensils'],
        startingGold: 110,
        proficiencies: ['Hospitality', 'Local Knowledge', 'Resource Management']
    },
    {
        id: 'guard',
        name: 'Guard',
        description: 'Professional protector skilled in law enforcement and security.',
        startingEquipment: ['guard_uniform', 'whistle', 'manacles', 'club'],
        startingGold: 75,
        proficiencies: ['Investigation', 'Intimidation', 'Law Knowledge']
    },
    {
        id: 'apprentice',
        name: 'Apprentice',
        description: 'Young learner gaining experience in various trades.',
        startingEquipment: ['basic_tools', 'apprentice_robes', 'practice_materials', 'mentor_letter'],
        startingGold: 25,
        proficiencies: ['Eager Learning', 'Basic Crafting', 'Errand Running']
    }
];
