import { Background } from '../types/Character';

export const BACKGROUNDS: Background[] = [
    {
        id: 'noble',
        name: 'Noble',
        description: 'Born into privilege with access to wealth and political connections.',
        skillBonuses: {
            charisma: 1,
            knowledge: 1
        },
        startingEquipment: ['signet_ring', 'fine_clothes', 'noble_seal', 'family_heirloom'],
        backgroundFeature: 'Position of Privilege - Access to noble courts and high society.'
    },
    {
        id: 'criminal',
        name: 'Criminal',
        description: 'Life of crime has taught you survival skills and street smarts.',
        skillBonuses: {
            dexterity: 1,
            intuition: 1
        },
        startingEquipment: ['crowbar', 'dark_clothes', 'belt_pouch', 'criminal_contact_list'],
        backgroundFeature: 'Criminal Contact - Network of criminal associates and informants.'
    },
    {
        id: 'folk_hero',
        name: 'Folk Hero',
        description: 'A champion of the common people who stood against tyranny.',
        skillBonuses: {
            strength: 1,
            charisma: 1
        },
        startingEquipment: ['smiths_tools', 'shovel', 'work_clothes', 'belt_pouch'],
        backgroundFeature: 'Rustic Hospitality - Common folk provide shelter and aid.'
    },
    {
        id: 'acolyte',
        name: 'Acolyte',
        description: 'Servant of a religious order with knowledge of divine mysteries.',
        skillBonuses: {
            intuition: 1,
            knowledge: 1
        },
        startingEquipment: ['holy_symbol', 'prayer_book', 'incense', 'vestments'],
        backgroundFeature: 'Shelter of the Faithful - Access to temples and religious aid.'
    },
    {
        id: 'hermit',
        name: 'Hermit',
        description: 'Years of solitude have granted wisdom and self-reliance.',
        skillBonuses: {
            constitution: 1,
            intuition: 1
        },
        startingEquipment: ['herbalism_kit', 'scroll_case', 'winter_blanket', 'meditation_beads'],
        backgroundFeature: 'Discovery - Knowledge of a significant secret or mystery.'
    },
    {
        id: 'outlander',
        name: 'Outlander',
        description: 'Raised in the wilderness far from civilization.',
        skillBonuses: {
            constitution: 1,
            strength: 1
        },
        startingEquipment: ['staff', 'hunting_trap', 'traveler_clothes', 'belt_pouch'],
        backgroundFeature: 'Wanderer - Excellent memory for geography and natural features.'
    },
    {
        id: 'sage',
        name: 'Sage',
        description: 'Dedicated scholar with vast knowledge and research skills.',
        skillBonuses: {
            knowledge: 2
        },
        startingEquipment: ['ink_and_quill', 'letter_from_colleague', 'scholar_robes', 'belt_pouch'],
        backgroundFeature: 'Researcher - Access to libraries and research institutions.'
    },
    {
        id: 'charlatan',
        name: 'Charlatan',
        description: 'Master of deception who has lived by wits and charm.',
        skillBonuses: {
            charisma: 1,
            dexterity: 1
        },
        startingEquipment: ['forgery_kit', 'disguise_kit', 'fine_clothes', 'signet_ring_fake'],
        backgroundFeature: 'False Identity - Maintained disguise and documentation.'
    },
    {
        id: 'guild_artisan',
        name: 'Guild Artisan',
        description: 'Member of a trade guild with crafting expertise.',
        skillBonuses: {
            knowledge: 1,
            charisma: 1
        },
        startingEquipment: ['artisan_tools', 'letter_of_introduction', 'traveler_clothes', 'belt_pouch'],
        backgroundFeature: 'Guild Membership - Support and resources from your trade guild.'
    },
    {
        id: 'entertainer',
        name: 'Entertainer',
        description: 'Performer who has thrilled audiences with talent and charisma.',
        skillBonuses: {
            charisma: 1,
            dexterity: 1
        },
        startingEquipment: ['musical_instrument', 'favor_from_admirer', 'costume', 'belt_pouch'],
        backgroundFeature: 'By Popular Demand - Always find a place to perform for lodging.'
    },
    {
        id: 'soldier',
        name: 'Soldier',
        description: 'Trained warrior with military discipline and experience.',
        skillBonuses: {
            strength: 1,
            constitution: 1
        },
        startingEquipment: ['rank_insignia', 'deck_of_cards', 'common_clothes', 'belt_pouch'],
        backgroundFeature: 'Military Rank - Authority over soldiers and access to fortresses.'
    },
    {
        id: 'urchin',
        name: 'Urchin',
        description: 'Survivor of the streets with cunning and resourcefulness.',
        skillBonuses: {
            dexterity: 1,
            constitution: 1
        },
        startingEquipment: ['small_knife', 'city_map', 'pet_mouse', 'belt_pouch'],
        backgroundFeature: 'City Secrets - Knowledge of secret passages and safe houses.'
    }
];
