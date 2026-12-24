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
        backgroundFeature: 'A Name That Opens Doors - Seated at good tables, and expected to know which fork.'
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
        backgroundFeature: 'Somebody Who Knows Somebody - There is always a man at the back of the tavern.'
    },
    {
        id: 'local_hero',
        name: 'Local Hero',
        description: 'Did one brave thing at home, and has been introduced by it ever since.',
        skillBonuses: {
            strength: 1,
            charisma: 1
        },
        startingEquipment: ['smiths_tools', 'shovel', 'work_clothes', 'belt_pouch'],
        backgroundFeature: 'A Place by the Fire - Farmhouses that would turn others away find you a bench.'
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
        backgroundFeature: 'Temple Kitchen - Any house of your order will feed you and ask after your prayers.'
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
        backgroundFeature: 'Something Worked Out - Years alone with one question, and most of an answer.'
    },
    {
        id: 'woodlander',
        name: 'Woodlander',
        description: 'Raised in the wilderness far from civilization.',
        skillBonuses: {
            constitution: 1,
            strength: 1
        },
        startingEquipment: ['staff', 'hunting_trap', 'traveler_clothes', 'belt_pouch'],
        backgroundFeature: 'Never Quite Lost - Once you have walked a country you can walk it again in the dark.'
    },
    {
        id: 'sage',
        name: 'Sage',
        description: 'Dedicated scholar with vast knowledge and research skills.',
        skillBonuses: {
            knowledge: 2
        },
        startingEquipment: ['ink_and_quill', 'letter_from_colleague', 'scholar_robes', 'belt_pouch'],
        backgroundFeature: 'Knows Where to Look - If you do not have the answer you know whose shelf it is on.'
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
        backgroundFeature: 'Another Name - A second self, with papers, and a coat that fits.'
    },
    {
        id: 'guild_crafter',
        name: 'Guild Crafter',
        description: 'Member of a trade guild with crafting expertise.',
        skillBonuses: {
            knowledge: 1,
            charisma: 1
        },
        startingEquipment: ['artisan_tools', 'letter_of_introduction', 'traveler_clothes', 'belt_pouch'],
        backgroundFeature: 'Paid-up Dues - A workshop, a bed and a fair price wherever your guild hangs its sign.'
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
        backgroundFeature: 'Sings for Supper - An inn with a stage is an inn with a room for you.'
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
        backgroundFeature: 'Still Saluted - Old soldiers straighten up when you come in, and gates open sooner.'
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
        backgroundFeature: 'Rooftops and Drains - You know the ways through a town that are not streets.'
    }
];
