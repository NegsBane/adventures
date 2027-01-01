import { Appearance } from './Appearance';
import { CharacterSkills } from './Skills';
import { ActiveCondition } from '../../magic/types/Condition';
import { Price } from '../../items/types/Item';

// Core character attributes and statistics
export interface CharacterAttributes {
    strength: number;
    dexterity: number;
    constitution: number;
    intuition: number;
    knowledge: number;
    charisma: number;
}

// Character control type
export type ControlType = 'user' | 'ai' | 'monster';

// Equipment slot types
export type EquipmentSlot =
    | 'head'
    | 'chest'
    | 'legs'
    | 'feet'
    | 'hands'
    | 'main_hand'
    | 'off_hand'
    /**
     * A bow, a crossbow, a sling: what they shoot or throw with. Its own slot, so a sword and a shield stay in
     * the hands under it and one key changes from one to the other (`Character.drawn`, `utils/Hands.ts`).
     */
    | 'ranged'
    | 'ring_1'
    | 'ring_2'
    | 'neck'
    | 'back'
    /**
     * Specialty ammunition, worn rather than spent.
     *
     * Deliberately **not** a consumable. Counting arrows is a bookkeeping game this one is
     * not, and a party that ran out of them in the middle of a dungeon would be the hard
     * fail the charter rules out. So a quiver of broadheads is worn the way a ring is worn:
     * it does nothing on its own, and it makes the right weapon better.
     *
     * See `items/utils/Ammunition.ts` for which ammunition fits which weapon.
     */
    | 'ammunition'
    /**
     * A tool, worn on the belt for the same reasons the quiver is worn.
     *
     * Lockpicks, a crowbar, a mirror on a stick. It does nothing on its own and it never
     * runs down; what it does is make one **kind of effort** better, which means the slot
     * is a guess about what the party is walking into. See `items/utils/Tools.ts`.
     *
     * Never a requirement. A locked door yields to Athletics with an empty belt, and a tool
     * that was the only way through would be a spec-check wall wearing a friendlier name.
     */
    | 'utility'
    /**
     * What they carry everything else in: a backpack, a sack, a scroll case.
     *
     * Worn for the room it makes. While it is worn the character can carry more before the
     * load starts to tell, by however much that container holds — see
     * `items/utils/Containers.ts`. One at a time, like the belt and the quiver.
     */
    | 'container'
    /**
     * What they harvest with: a pick, a sickle, a hunting knife.
     *
     * Its own slot rather than the belt's, so getting ready for a copper seam never means
     * taking the lockpicks off — see `items/utils/GatheringTools.ts`. Helps Mining, Farming or
     * Gathering at a node on the overland map, and nothing else.
     */
    | 'gathering'
    /**
     * A tent, a bedroll, a tinderbox — see `items/utils/CampGear.ts`. Counted for the whole
     * party when it makes camp: more health back, and fewer nights interrupted.
     */
    | 'camping'
    /**
     * A signet ring, a lute, a pack of cards — see `items/utils/SocialItems.ts`. A small bonus to
     * the skills it suits, said as a reason when they are rolled.
     */
    | 'social'
    /**
     * A compass, a field journal, chalk, snowshoes — see `items/utils/ExplorationGear.ts`.
     * Counted for the whole party as the chance to escape a random encounter.
     */
    | 'exploration';

// Equipment mapping
export type Equipment = {
    [key in EquipmentSlot]?: string; // Item ID from the items system
};

// Backpack inventory
export interface Inventory {
    capacity: number;
    items: Array<{
        itemId: string;
        quantity: number;
        position?: number; // For organized inventory
        /**
         * Charges left in *this* copy of a charged magical item.
         *
         * Here rather than on the `Item` because an item id is shared by every copy in the
         * world: charges on the catalogue entry would mean one wand and everybody holding
         * it spending the same seven shots.
         *
         * Absent means full, the same reading `focus` and `knownSpells` use — a wand picked
         * up before this field existed is a working wand, not a spent one.
         */
        charges?: number;
        /**
         * Uses spent on the copy in use of a tool that wears out (`Item.wearsOut`): a crude
         * tool. When it reaches the item's `wearsOut`, that copy breaks and the next starts
         * fresh. Absent means unused, so a stack of three is three whole tools.
         */
        wear?: number;
    }>;
}

// Race definitions
export interface Race {
    id: string;
    name: string;
    description: string;
    category?: string; // Category for grouping (e.g., "Undead", "Draconic", etc.)
    attributeModifiers: Partial<CharacterAttributes>;
    specialAbilities?: string[];
    /** `gargantuan` covers four cells, two by two, and is met only in a lair — see `game-map/utils/Footprint.ts`. */
    size: 'tiny' | 'small' | 'medium' | 'large' | 'huge' | 'gargantuan';
    speed: number; // Movement speed in cells per turn
    /**
     * How dangerous this is, 1 to 5. Monster races only.
     *
     * On the race rather than in a second table keyed by id, and the reason is a finding
     * rather than a preference: it *was* a second table, in `world/utils/Threat.ts`, and
     * adding thirty-four monsters meant editing both in lockstep. A race missing from one
     * is unrateable; missing from the other, unmeetable. Neither fails loudly.
     *
     * Still a *written* number rather than one derived from `attributeModifiers` — summed,
     * a Zombie scores 17 and a Minotaur 11, because the undead at the top of the roster
     * were authored more generously than the hybrids below them. How dangerous a thing
     * *should be* is a design decision and belongs somewhere a person can argue with it.
     *
     * Optional: a player race has no tier, and anything unrated is treated as the middle
     * rather than as vermin.
     */
    threat?: 1 | 2 | 3 | 4 | 5;
    /**
     * Spell ids this creature is born knowing — see `features/magic`.
     *
     * On the **race** rather than on a class, because a monster’s class is drawn at random
     * when it spawns: a kobold shaman that could only cast when the dice made it a wizard
     * would be a kobold shaman two thirds of the time and a kobold the rest. What it is
     * decides what it knows.
     *
     * Set per race in `races.json`, so an authored monster can cast.
     */
    knownSpells?: string[];
    /**
     * The seasons this creature is abroad in, on the road. Absent is all year.
     *
     * Asked of the encounter tables only (`EncounterTables.racesForBiome`), so a creature
     * kept to winter still turns up in a dungeon in July: underground there is no season. A
     * string rather than `Season` so this file does not reach into the world's types.
     */
    seasons?: Array<'spring' | 'summer' | 'autumn' | 'winter'>;
    /**
     * A creature of the night (`races.json`): bats, wolves, the undead. At a base, where there is
     * night (the base plan's *Day/night & season effects*), dens and raids draw it after dark and
     * leave it out by day (`EncounterTables.racesForBiome`). The overland and dungeons, which keep
     * no night, draw as they always did.
     */
    nocturnal?: boolean;
    /**
     * The faction this is a soldier of, if it is one (`factions/types/Faction.FactionId`).
     *
     * A soldier is met only as its faction's forces, raiding a base whose region it holds
     * (`bases/utils/Raids.ts`): never on the road, in a dungeon, summoned or hunted for a bounty.
     * `Roster.monsterRoster` leaves soldiers out, and so does every draw made from it. A string
     * rather than `FactionId` so this file does not reach into the factions' types.
     */
    faction?: 'crown' | 'covenant' | 'consortium' | 'freeholders';
}

// Class definitions
export interface CharacterClass {
    id: string;
    name: string;
    description: string;
    primaryAttribute: keyof CharacterAttributes;
    startingEquipment: string[]; // Item IDs
    classAbilities?: string[];
    hitDieType: 4 | 6 | 8 | 10 | 12; // For calculating health
    /**
     * Spell ids this class begins knowing — see `features/magic`.
     *
     * A starting list, **not a gate**. Nothing checks class when a spell is cast: a fighter
     * who learns one can cast it, badly, because the skill is what decides and the charter
     * asks that creative builds be viable rather than merely permitted.
     */
    startingSpells?: string[];
}

// Profession definitions
export interface Profession {
    id: string;
    name: string;
    description: string;
    startingEquipment: string[]; // Item IDs
    startingGold: number;
    proficiencies?: string[];
}

// Background definitions
export interface Background {
    id: string;
    name: string;
    description: string;
    skillBonuses?: Partial<CharacterAttributes>;
    startingEquipment?: string[]; // Item IDs
    backgroundFeature?: string;
}

// Avatar data
export interface Avatar {
    id: string;
    name: string;
    imageData: string; // Base64 encoded image or SVG data
    /**
     * Matched against a **race id** when the creator offers avatars for a race, plus the
     * catch-alls `monster` and `other`.
     *
     * A string rather than a union, and that is not laziness. Monster races are authored —
     * anyone can add one to `races.json` with any id they like — so a closed
     * list of categories could never keep up, and the union it replaced had already fallen
     * three races behind the ones the game shipped with.
     */
    category: string;
}

/** A lasting wound. Penalties are small and always removable — never a death spiral. */
export interface Injury {
    id: string;
    name: string;
    description: string;
    /** Attribute penalties while the injury lasts. */
    attributePenalties: Partial<CharacterAttributes>;
    /** Cells of movement lost. */
    speedPenalty?: number;
    /** True once it has healed into a scar: flavour only, no penalty. */
    scarred?: boolean;
}

/**
 * The last meal or drink taken, and what it is still doing for them.
 *
 * The bonus is **copied** onto the character rather than looked up from the recipe each time,
 * so a recipe edited or removed later cannot change what somebody already ate — and so the
 * point of use (`crafting/utils/Fed.ts`) needs no catalogue to read it.
 */
export interface Nourishment {
    /** What it was: *Hearth Bread*. */
    name: string;
    /** How many ingredients went into it, which is what sized the bonus. */
    tier: number;
    bonuses: Partial<CharacterAttributes>;
}

/** A formative event in a companion's past. */
export interface LifeEvent {
    id: string;
    /** One-line summary shown in the guild and on the character sheet. */
    summary: string;
    /** Settlement the event is tied to, if any — the hook for a personal quest. */
    homeName?: string;
}

// Complete character definition
export interface Character {
    id: string;
    name: string;
    controlType: ControlType;
    level: number;

    // Core stats
    attributes: CharacterAttributes;
    skills: CharacterSkills;
    currentHealth: number;
    maxHealth: number;
    /** A monster that a dungeon is about, or that holds its lair: it may leave a prize (`Loot.rollBossPrize`). */
    dungeonBoss?: boolean;

    // Character identity
    race: Race;
    characterClass: CharacterClass;
    profession: Profession;
    background: Background;

    // Visual representation
    avatar: Avatar;

    // Equipment and inventory
    equipment: Equipment;
    /** Which of their weapons is in hand, where they wear one of each kind. Absent: the one for near. */
    drawn?: 'ranged' | 'melee';
    inventory: Inventory;

    // Experience and progression
    experience: number;
    nextLevelExperience: number;
    availableAttributePoints?: number; // Points available for attribute allocation

    /**
     * Lasting wounds from being downed. Cleared by guild downtime.
     * Absent on most characters, so it is optional rather than an empty array everywhere.
     */
    injuries?: Injury[];

    /**
     * Their wounds have been tended since they last rested. Field Medicine closes what it can
     * once; the rest wants a night's sleep — see `SkillUses` `tend`. Cleared by any rest.
     */
    tendedSinceRest?: boolean;

    /**
     * A companion who fights on their own: their turn in a fight is played for them, by the same
     * mind the monsters use, when the player ends the party's turn. Set on the turn-order strip.
     * Absent means the player gives the orders.
     */
    fightsAlone?: boolean;

    /**
     * Which cut of figure they are drawn as on the map — see `sprites/types.ts`. Chosen when they
     * are made, and on their sheet. Absent for anyone made before figures existed, who are given
     * one that stays the same for them (`sprites/utils/Figures.figureSexOf`) until it is chosen.
     */
    sex?: 'female' | 'male';

    /**
     * How they look, where it differs from the usual of their race: `Appearance.ts`. Chosen when they are made, and later
     * at the mirror. Absent for anyone made before there was a choice, who have the usual looks (`utils/Looks.bodyOf`).
     */
    appearance?: Appearance;

    /**
     * Backstory hook on a found or hired companion — "exiled from Oakhaven". The quest
     * system reads these to generate personal side-content (Slice 5).
     */
    lifeEvent?: LifeEvent;

    /**
     * Which run this character belongs to, if any.
     *
     * A companion found in a street belongs to the game that found them. A character
     * made in the Character Builder belongs to nobody and may found any game — which is
     * the whole of what more than one save needed from this file.
     *
     * **Absent means the library**, and that is the safe reading: with several games in
     * storage and no stamp, the first run’s companions were offered as founders of the
     * second, and choosing one would have put the same person in two parties at once.
     *
     * See `party/utils/Games.ts`.
     */
    partyId?: string;

    /**
     * Burning, poisoned, held — see `magic/types/Condition.ts`.
     *
     * Shaped like `injuries`, which is the nearest existing thing, and different from it in
     * the way that matters: an injury is a downtime concept cleared at a guild, a condition
     * is measured in rounds and ticks on the afflicted character’s own turn.
     *
     * Absent rather than empty when there are none, so a save file does not grow an empty
     * array the first time anything happens to anybody.
     */
    conditions?: ActiveCondition[];

    /**
     * Spells offered by a level and not yet chosen between.
     *
     * Set by `awardExperience` and cleared by taking one or turning them down — see
     * `magic/utils/Advancement.ts`. Absent is the normal state: there is no offer
     * outstanding, which is true of every character who has not just levelled and of
     * everyone who casts nothing.
     */
    spellOffer?: { level: number; spellIds: string[] };

    /**
     * Coin this character is carrying that has not reached a party purse yet.
     *
     * Set from their profession at creation. A character exists before a party does — the
     * Character Builder makes people who may never join one — so the money waits here and
     * is absorbed into the shared purse when they are recruited.
     *
     * Absent once absorbed, which is what stops it being counted twice.
     */
    gold?: Price;

    /**
     * Focus in hand, for casting — see `magic/utils/Casting.ts`.
     *
     * Current only. The **maximum is derived** rather than stored, by `maxFocusOf`: a stored
     * maximum has to be recomputed everywhere a level or an attribute moves, which `maxHealth`
     * already demonstrates the cost of. Absent means full, so a character saved before magic
     * existed walks into their first fight with everything available rather than with nothing.
     */
    focus?: number;

    /**
     * Spell ids this character can cast — see `features/magic`.
     *
     * Ids rather than records, because a spell is an authored asset a player may edit: a
     * character who had copied the spell would keep casting the old one, and the edit would
     * appear to have half worked. The catalogue is looked up at cast time (`Spellbook.ts`).
     *
     * Optional, so every character saved before magic existed loads unchanged and simply
     * knows nothing.
     */
    knownSpells?: string[];

    /**
     * How far each known spell has been raised, by id — 1 to 5; absent is 0, the spell as
     * written. See `magic/utils/Power.ts`. Raised on levelling up, instead of taking a new
     * spell.
     */
    spellPower?: Record<string, number>;

    /**
     * The meal and the drink they last had — see `crafting/utils/Kitchen.ts`.
     *
     * One of each, and each lasts until the next one of its kind replaces it. Not cleared by
     * rest, by a fight or by time: what was asked for is a bonus that holds *until another is
     * consumed*, so the only thing that ends a meal is eating again.
     *
     * Read at the point of use, like injuries and conditions, never written into `attributes`.
     * Absent until they first eat.
     */
    fed?: { meal?: Nourishment; drink?: Nourishment };
    /**
     * A good night's sleep in a comfortable bedroom at a base (`bases/utils/Comfort.restBuffFor`):
     * a bonus as a meal's, read as a meal's is, until the next night.
     */
    rested?: Nourishment;

    // Metadata
    createdAt: Date;
    updatedAt: Date;
    notes?: string;
}

// Character creation template
export interface CharacterTemplate {
    id: string;
    name: string;
    description: string;
    race: string; // Race ID
    characterClass: string; // Class ID
    profession: string; // Profession ID
    background: string; // Background ID
    suggestedAvatar?: string; // Avatar ID
}

// Utility functions for character calculations
export const calculateHealth = (character: Character): number => {
    const baseHealth = 10;
    const constitutionModifier = Math.floor((character.attributes.constitution - 10) / 2);
    const classModifier = character.characterClass.hitDieType;

    return baseHealth + constitutionModifier + classModifier + (character.level - 1) * (classModifier / 2);
};

/**
 * Base carrying capacity in pounds, before Strength.
 *
 * Was 40. Characters start with attributes of about 0–4 and a class, profession and
 * background kit that together weigh 15 to 115 lb, so at 40 most fighters — 1,194 of 1,344
 * builds, and 4,942 of 16,128 builds overall — walked out of character creation
 * Overburdened: −4 to every skill check, a fraction of their movement, and heard from the
 * full nine cells. At 80, 518 builds start Overburdened (96 fighters), nearly all of them
 * carrying a kit with an outlier in it — the Blacksmith's 50 lb anvil.
 */
export const BASE_CARRYING_CAPACITY = 80;

export const calculateCarryingCapacity = (character: Character): number => {
    const baseCapacity = BASE_CARRYING_CAPACITY;
    const strengthModifier = character.attributes.strength * 5; // 5 pounds per strength point
    return baseCapacity + strengthModifier;
};

// Calculate total weight of items in inventory and equipment
export const calculateTotalWeight = (character: Character, items: Array<{ id: string; name: string; weight: number; category: string }>): number => {
    let totalWeight = 0;

    // Add weight from inventory items
    character.inventory.items.forEach(inventoryItem => {
        const item = items.find(i => i.id === inventoryItem.itemId);
        if (item) {
            totalWeight += item.weight * inventoryItem.quantity;
        }
    });

    // Add weight from equipped items
    Object.values(character.equipment).forEach(itemId => {
        if (itemId) {
            const item = items.find(i => i.id === itemId);
            if (item) {
                totalWeight += item.weight;
            }
        }
    });

    return totalWeight;
};
