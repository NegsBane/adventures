/**
 * Comprehensive Skill System
 * Defines all skills, their associated attributes, and progression mechanics
 */

import { CharacterAttributes } from './Character';

// Skill definitions with their associated attributes
export interface Skill {
    id: string;
    name: string;
    description: string;
    attribute: keyof CharacterAttributes;
    category: SkillCategory;
    untrained: boolean; // Can this skill be used without training?
    examples: string[]; // Usage examples
}

// Skill categories for organization
export enum SkillCategory {
    COMBAT = 'combat',
    PHYSICAL = 'physical',
    MENTAL = 'mental',
    SOCIAL = 'social',
    CRAFTING = 'crafting',
    SURVIVAL = 'survival',
    ACADEMIC = 'academic',
    MAGICAL = 'magical'
}

// Character's skill proficiencies and progression
export interface CharacterSkills {
    [skillId: string]: {
        level: number;         // 0-25: Current skill level
        bonus: number;         // Additional bonuses from equipment, race, etc.
        experience: number;    // XP in this skill for tracking usage
    };
}

// Skill level definitions (replacing the old rank system)
export enum SkillLevel {
    UNTRAINED = 0,          // 0 - No bonus
    NOVICE = 5,             // 1-5 - Basic competency
    ADEPT = 10,             // 6-10 - Skilled practitioner  
    EXPERT = 15,            // 11-15 - Professional level
    MASTER = 20,            // 16-20 - Expert level
    GRANDMASTER = 25        // 21-25 - Legendary mastery
}

// Skill progression configuration
export const SKILL_PROGRESSION = {
    MAX_LEVEL: 25,
    BASE_CHANCE: 50,        // Base chance to level up (50%)
    CHANCE_REDUCTION: 2,    // Reduction per level (-2% per level)
    MIN_CHANCE: 2,          // Minimum chance to level up (2%)

    // Background and class bonuses
    MAX_BACKGROUND_BONUS: 1,
    MAX_CLASS_BONUS: 1
};

// Calculate skill bonus based on level (linear progression)
export const getSkillBonus = (level: number): number => {
    return Math.min(level, SKILL_PROGRESSION.MAX_LEVEL);
};

// Calculate chance to level up a skill
export const calculateLevelUpChance = (currentLevel: number): number => {
    if (currentLevel >= SKILL_PROGRESSION.MAX_LEVEL) return 0;

    const targetLevel = currentLevel + 1;
    const chance = SKILL_PROGRESSION.BASE_CHANCE - ((targetLevel - 1) * SKILL_PROGRESSION.CHANCE_REDUCTION);

    return Math.max(chance, SKILL_PROGRESSION.MIN_CHANCE);
};

// Roll for skill level up
export const rollForSkillLevelUp = (currentLevel: number): boolean => {
    if (currentLevel >= SKILL_PROGRESSION.MAX_LEVEL) return false;

    const chance = calculateLevelUpChance(currentLevel);
    const roll = Math.random() * 100;

    return roll < chance;
};

// Get skill level category name
export const getSkillLevelCategory = (level: number): string => {
    if (level === 0) return 'Untrained';
    if (level <= 5) return 'Novice';
    if (level <= 10) return 'Adept';
    if (level <= 15) return 'Expert';
    if (level <= 20) return 'Master';
    return 'Grandmaster';
};

// Get detailed skill level description
export const getSkillLevelDescription = (level: number): string => {
    const category = getSkillLevelCategory(level);
    return level === 0 ? category : `${category} (Level ${level})`;
};

// All available skills in the game
export const SKILLS: Record<string, Skill> = {
    // COMBAT SKILLS (Strength/Dexterity based)
    melee_weapons: {
        id: 'melee_weapons',
        name: 'Melee Weapons',
        description: 'Proficiency with swords, axes, maces, and other close-combat weapons',
        attribute: 'strength',
        category: SkillCategory.COMBAT,
        untrained: true,
        examples: ['Sword fighting', 'Axe combat', 'Mace wielding', 'Polearm techniques']
    },
    ranged_weapons: {
        id: 'ranged_weapons',
        name: 'Ranged Weapons',
        description: 'Skill with bows, crossbows, throwing weapons, and other projectiles',
        attribute: 'dexterity',
        category: SkillCategory.COMBAT,
        untrained: true,
        examples: ['Archery', 'Crossbow shooting', 'Throwing knives', 'Sling accuracy']
    },
    shields: {
        id: 'shields',
        name: 'Shield Usage',
        description: 'Defensive techniques and shield combat maneuvers',
        attribute: 'strength',
        category: SkillCategory.COMBAT,
        untrained: true,
        examples: ['Shield blocking', 'Shield bash', 'Formation fighting', 'Cover tactics']
    },
    dodge: {
        id: 'dodge',
        name: 'Dodge',
        description: 'Avoiding attacks through agility and quick reflexes',
        attribute: 'dexterity',
        category: SkillCategory.COMBAT,
        untrained: true,
        examples: ['Evasive movement', 'Rolling', 'Sidestepping', 'Combat mobility']
    },

    // PHYSICAL SKILLS
    athletics: {
        id: 'athletics',
        name: 'Athletics',
        description: 'Physical prowess including climbing, jumping, swimming, and endurance',
        attribute: 'strength',
        category: SkillCategory.PHYSICAL,
        untrained: true,
        examples: ['Climbing walls', 'Swimming across rivers', 'Long jumps', 'Breaking down doors']
    },
    stealth: {
        id: 'stealth',
        name: 'Stealth',
        description: 'Moving silently and remaining hidden from detection',
        attribute: 'dexterity',
        category: SkillCategory.PHYSICAL,
        untrained: true,
        examples: ['Sneaking past guards', 'Hiding in shadows', 'Silent movement', 'Camouflage']
    },
    acrobatics: {
        id: 'acrobatics',
        name: 'Acrobatics',
        description: 'Balance, tumbling, and complex physical maneuvers',
        attribute: 'dexterity',
        category: SkillCategory.PHYSICAL,
        untrained: true,
        examples: ['Tightrope walking', 'Backflips', 'Balancing on ledges', 'Parkour moves']
    },
    sleight_of_hand: {
        id: 'sleight_of_hand',
        name: 'Sleight of Hand',
        description: 'Pickpocketing, lockpicking, and manual dexterity tricks',
        attribute: 'dexterity',
        category: SkillCategory.PHYSICAL,
        untrained: false,
        examples: ['Pickpocketing', 'Lock picking', 'Palming objects', 'Card tricks']
    },

    // MENTAL SKILLS
    perception: {
        id: 'perception',
        name: 'Perception',
        description: 'Noticing details, spotting hidden things, and environmental awareness',
        attribute: 'intuition',
        category: SkillCategory.MENTAL,
        untrained: true,
        examples: ['Spotting traps', 'Hearing approaching enemies', 'Finding secret doors', 'Reading body language']
    },
    investigation: {
        id: 'investigation',
        name: 'Investigation',
        description: 'Systematic searching and logical deduction',
        attribute: 'knowledge',
        category: SkillCategory.MENTAL,
        untrained: true,
        examples: ['Searching for clues', 'Analyzing evidence', 'Solving puzzles', 'Research']
    },
    insight: {
        id: 'insight',
        name: 'Insight',
        description: 'Understanding motivations and detecting deception',
        attribute: 'intuition',
        category: SkillCategory.MENTAL,
        untrained: true,
        examples: ['Detecting lies', 'Reading intentions', 'Understanding emotions', 'Predicting behavior']
    },

    // SOCIAL SKILLS
    persuasion: {
        id: 'persuasion',
        name: 'Persuasion',
        description: 'Convincing others through charm, logic, or emotional appeal',
        attribute: 'charisma',
        category: SkillCategory.SOCIAL,
        untrained: true,
        examples: ['Negotiating prices', 'Convincing guards', 'Rally allies', 'Diplomatic talks']
    },
    intimidation: {
        id: 'intimidation',
        name: 'Intimidation',
        description: 'Using fear and presence to influence others',
        attribute: 'strength',
        category: SkillCategory.SOCIAL,
        untrained: true,
        examples: ['Threatening enemies', 'Extracting information', 'Crowd control', 'Psychological warfare']
    },
    deception: {
        id: 'deception',
        name: 'Deception',
        description: 'Lying convincingly and misdirecting others',
        attribute: 'charisma',
        category: SkillCategory.SOCIAL,
        untrained: true,
        examples: ['Telling believable lies', 'Creating false identities', 'Bluffing in games', 'Misdirection']
    },
    performance: {
        id: 'performance',
        name: 'Performance',
        description: 'Entertaining others through acting, music, or storytelling',
        attribute: 'charisma',
        category: SkillCategory.SOCIAL,
        untrained: true,
        examples: ['Singing', 'Acting', 'Dancing', 'Storytelling', 'Instrument playing']
    },

    // CRAFTING SKILLS
    smithing: {
        id: 'smithing',
        name: 'Smithing',
        description: 'Creating and repairing metal weapons, armor, and tools',
        attribute: 'strength',
        category: SkillCategory.CRAFTING,
        untrained: false,
        examples: ['Forging swords', 'Repairing armor', 'Creating tools', 'Working with metal']
    },
    /*
     * Making weapons and armour on the Crafting tab — see `crafting/data/Smithy.ts`. Smithing,
     * above, is the furnace: ore into ingots, and (in a later step) tools. These two are what
     * is done with the ingots. Untrained, because anybody can beat a blade straight; the skill
     * is what makes it come out right.
     */
    weaponsmith: {
        id: 'weaponsmith',
        name: 'Weaponsmith',
        description: 'Making blades, hafted weapons, bows and their ammunition',
        attribute: 'strength',
        category: SkillCategory.CRAFTING,
        untrained: true,
        examples: ['Forging a sword', 'Hafting an axe', 'Stringing a bow', 'Fletching arrows']
    },
    armorer: {
        id: 'armorer',
        name: 'Armorer',
        description: 'Making armour, helmets and shields that fit and hold',
        attribute: 'dexterity',
        category: SkillCategory.CRAFTING,
        untrained: true,
        examples: ['Riveting mail', 'Shaping a breastplate', 'Boiling leather', 'Rimming a shield']
    },
    crafting: {
        id: 'crafting',
        name: 'Crafting',
        description: 'General creation of items from wood, leather, cloth, and other materials',
        attribute: 'dexterity',
        category: SkillCategory.CRAFTING,
        untrained: true,
        examples: ['Woodworking', 'Leatherworking', 'Tailoring', 'Jewelry making']
    },
    alchemy: {
        id: 'alchemy',
        name: 'Alchemy',
        description: 'Creating potions, poisons, and magical substances',
        attribute: 'knowledge',
        category: SkillCategory.CRAFTING,
        untrained: false,
        examples: ['Brewing health potions', 'Creating poisons', 'Mixing reagents', 'Identifying substances']
    },
    /*
     * Intuition rather than knowledge: a recipe is written down for everyone (every recipe is
     * open to every character), so what separates a cook from somebody burning the onions is
     * judgement — when it is done, how much salt. Untrained, because anybody can try.
     */
    cooking: {
        id: 'cooking',
        name: 'Cooking',
        description: 'Turning ingredients into meals and drinks worth having',
        attribute: 'intuition',
        category: SkillCategory.CRAFTING,
        untrained: true,
        examples: ['Baking bread', 'Roasting game', 'Brewing ale', 'Making a stew go further']
    },

    /*
     * Salves, poultices and the other things worked from fresh herbs by hand — see
     * `crafting/data/Apothecary.ts`. Apart from Alchemy, which is what is bottled, and from
     * Medicine, which is what is done to a patient. Untrained: a poultice is kitchen work.
     */
    herbalism: {
        id: 'herbalism',
        name: 'Herbalism',
        description: 'Working fresh herbs into salves, poultices and remedies',
        attribute: 'intuition',
        category: SkillCategory.CRAFTING,
        untrained: true,
        examples: ['Mixing a poultice', 'Rendering a salve', 'Drying feverfew', 'Masking a scent']
    },

    // SURVIVAL SKILLS
    survival: {
        id: 'survival',
        name: 'Survival',
        description: 'Wilderness navigation, foraging, and environmental adaptation',
        attribute: 'intuition',
        category: SkillCategory.SURVIVAL,
        untrained: true,
        examples: ['Finding food', 'Building shelter', 'Navigation', 'Weather prediction']
    },
    animal_handling: {
        id: 'animal_handling',
        name: 'Animal Handling',
        description: 'Training, calming, and controlling animals',
        attribute: 'charisma',
        category: SkillCategory.SURVIVAL,
        untrained: true,
        examples: ['Riding horses', 'Calming wild animals', 'Training pets', 'Understanding animal behavior']
    },
    tracking: {
        id: 'tracking',
        name: 'Tracking',
        description: 'Following trails and reading signs in nature',
        attribute: 'intuition',
        category: SkillCategory.SURVIVAL,
        untrained: false,
        examples: ['Following footprints', 'Reading animal signs', 'Predicting movement', 'Age assessment of tracks']
    },

    /*
     * Harvesting the overland map — see `features/gathering`. One skill per kind of node, so
     * the party member who is good with stone is not automatically good with sheep. All three
     * untrained: anybody can swing a pick, and it is the skill that makes the swing worth it.
     */
    mining: {
        id: 'mining',
        name: 'Mining',
        description: 'Getting ore, stone and clay out of the ground',
        attribute: 'strength',
        category: SkillCategory.SURVIVAL,
        untrained: true,
        examples: ['Working a copper seam', 'Quarrying stone', 'Digging clay', 'Prising out a gem']
    },
    farming: {
        id: 'farming',
        name: 'Farming',
        description: 'Getting milk, wool, eggs and grain from animals and fields',
        attribute: 'knowledge',
        category: SkillCategory.SURVIVAL,
        untrained: true,
        examples: ['Milking', 'Shearing', 'Reaping a field', 'Taking honey without the stings']
    },
    gathering: {
        id: 'gathering',
        name: 'Gathering',
        description: 'Finding what grows and runs wild, and bringing it back',
        attribute: 'intuition',
        category: SkillCategory.SURVIVAL,
        untrained: true,
        examples: ['Picking fruit and nuts', 'Foraging herbs', 'Fishing', 'Hunting along a trail']
    },
    /*
     * Felling and clearing: trees and brush, at a base (`bases/data/TileKinds.ts`) and the
     * overland's Timber Stands alike, so felling a tree is the same skill everywhere.
     */
    woodcutting: {
        id: 'woodcutting',
        name: 'Woodcutting',
        description: 'Felling trees and clearing brush, and getting good timber out of both',
        attribute: 'strength',
        category: SkillCategory.SURVIVAL,
        untrained: true,
        examples: ['Felling a tree', 'Clearing brush', 'Splitting logs', 'Cutting a path']
    },

    // ACADEMIC SKILLS
    history: {
        id: 'history',
        name: 'History',
        description: 'Knowledge of past events, cultures, and civilizations',
        attribute: 'knowledge',
        category: SkillCategory.ACADEMIC,
        untrained: true,
        examples: ['Ancient civilizations', 'Historical events', 'Cultural knowledge', 'Genealogy']
    },
    religion: {
        id: 'religion',
        name: 'Religion',
        description: 'Understanding of deities, faiths, and religious practices',
        attribute: 'knowledge',
        category: SkillCategory.ACADEMIC,
        untrained: true,
        examples: ['Divine lore', 'Religious ceremonies', 'Sacred texts', 'Theological debates']
    },
    /*
     * `MAGICAL` has been a category with nothing in it since the skill system was written.
     * Casting is what fills it: `arcana` moves here from `ACADEMIC` because it is no longer
     * only a body of knowledge — it is the roll that decides whether a spell lands — and
     * `channeling` joins it for the raw, unstudied kind.
     *
     * The category is display and grouping only; nothing keys off it mechanically. Moving
     * `arcana` therefore cannot disturb a saved character, whose skills are keyed by id.
     */
    arcana: {
        id: 'arcana',
        name: 'Arcana',
        description: 'Knowledge of magic, and the working of spells',
        attribute: 'knowledge',
        category: SkillCategory.MAGICAL,
        untrained: false,
        examples: ['Casting a studied spell', 'Magic theory', 'Magical creatures', 'Enchantment analysis']
    },
    channeling: {
        id: 'channeling',
        name: 'Channeling',
        description: 'Holding a working steady while it happens to you',
        attribute: 'intuition',
        category: SkillCategory.MAGICAL,
        untrained: false,
        examples: ['Casting without study', 'Steadying a wild working', 'Drawing on a place']
    },
    medicine: {
        id: 'medicine',
        name: 'Medicine',
        description: 'Healing techniques and understanding of anatomy',
        attribute: 'knowledge',
        category: SkillCategory.ACADEMIC,
        untrained: false,
        examples: ['First aid', 'Disease diagnosis', 'Surgery', 'Herbal remedies']
    }
};

// Calculate untrained penalty
export const getUntrainedPenalty = (skill: Skill, hasTraining: boolean): number => {
    if (skill.untrained || hasTraining) return 0;
    return -2; // Penalty for using trained-only skills without training
};
