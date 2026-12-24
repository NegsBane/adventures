import { Race } from '../types/Character';

export const RACES: Race[] = [
    {
        id: 'human',
        name: 'Human',
        description: 'Versatile and adaptable, humans are found in all walks of life.',
        attributeModifiers: {
            // Humans get balanced flexibility
            strength: 1,
            dexterity: 1
        },
        size: 'medium',
        speed: 6
    },
    {
        id: 'elf',
        name: 'Elf',
        description: 'Graceful and long-lived, elves are known for their agility and wisdom.',
        attributeModifiers: {
            dexterity: 2,
            intuition: 1,
            constitution: -1
        },
        specialAbilities: ['Keen Sight', 'Old Blood'],
        size: 'medium',
        speed: 6
    },
    {
        id: 'dwarf',
        name: 'Dwarf',
        description: 'Hardy mountain folk known for their craftsmanship and resilience.',
        attributeModifiers: {
            constitution: 2,
            strength: 1,
            charisma: -1
        },
        specialAbilities: ['Night Vision', 'Reads Stone', 'Hardy'],
        size: 'medium',
        speed: 5
    },
    {
        id: 'halfling',
        name: 'Halfling',
        description: 'Small, stubborn and quick on their feet, with a way of coming out of trouble the right side up.',
        attributeModifiers: {
            dexterity: 2,
            charisma: 1,
            strength: -1
        },
        specialAbilities: ['Good Fortune', 'Brave Heart', 'Small Target'],
        size: 'small',
        speed: 5
    },
    {
        id: 'orc',
        name: 'Orc',
        description: 'Powerful and fierce, orcs are natural warriors with strong instincts.',
        attributeModifiers: {
            strength: 2,
            constitution: 1,
            knowledge: -1
        },
        specialAbilities: ['Night Vision', 'Headlong Charge', 'Stout Frame'],
        size: 'medium',
        speed: 6
    },
    {
        id: 'gnome',
        name: 'Gnome',
        description: 'Small and clever, gnomes are natural inventors and scholars.',
        attributeModifiers: {
            knowledge: 2,
            constitution: 1,
            strength: -1
        },
        specialAbilities: ['Night Vision', 'Cunning Mind', 'Clever Hands'],
        size: 'small',
        speed: 5
    },
    {
        id: 'cinderscale',
        name: 'Cinderscale',
        description: 'A scaled people of the hot country, strong, proud and quick to warm to a stranger or a quarrel.',
        attributeModifiers: {
            strength: 2,
            charisma: 1,
            dexterity: -1
        },
        specialAbilities: ['Furnace Breath', 'Brave Blood', 'Sun-Basker'],
        size: 'medium',
        speed: 6
    },
    {
        id: 'fenhorn',
        name: 'Fenhorn',
        description: 'A horned people of the marshes, silver-tongued and curious, with a knack for small charms.',
        attributeModifiers: {
            charisma: 2,
            knowledge: 1,
            intuition: -1
        },
        specialAbilities: ['Night Vision', 'Cunning Tongue', 'Small Charms'],
        size: 'medium',
        speed: 6
    }
];
