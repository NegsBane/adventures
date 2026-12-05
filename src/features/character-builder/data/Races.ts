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
        specialAbilities: ['Keen Senses', 'Fey Ancestry'],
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
        specialAbilities: ['Darkvision', 'Stonecunning', 'Dwarven Resilience'],
        size: 'medium',
        speed: 5
    },
    {
        id: 'halfling',
        name: 'Halfling',
        description: 'Small but brave, halflings are naturally lucky and nimble.',
        attributeModifiers: {
            dexterity: 2,
            charisma: 1,
            strength: -1
        },
        specialAbilities: ['Lucky', 'Brave', 'Halfling Nimbleness'],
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
        specialAbilities: ['Darkvision', 'Aggressive', 'Powerful Build'],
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
        specialAbilities: ['Darkvision', 'Gnome Cunning', 'Tinker'],
        size: 'small',
        speed: 5
    },
    {
        id: 'dragonborn',
        name: 'Dragonborn',
        description: 'Draconic humanoids with breath weapons and natural armor.',
        attributeModifiers: {
            strength: 2,
            charisma: 1,
            dexterity: -1
        },
        specialAbilities: ['Breath Weapon', 'Draconic Resistance', 'Draconic Ancestry'],
        size: 'medium',
        speed: 6
    },
    {
        id: 'tiefling',
        name: 'Tiefling',
        description: 'Infernal heritage grants them supernatural charisma and minor magic.',
        attributeModifiers: {
            charisma: 2,
            knowledge: 1,
            intuition: -1
        },
        specialAbilities: ['Darkvision', 'Hellish Resistance', 'Infernal Legacy'],
        size: 'medium',
        speed: 6
    }
];
