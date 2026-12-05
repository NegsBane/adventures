import { Character, CharacterAttributes, ControlType, Avatar, calculateHealth, calculateCarryingCapacity } from '../types/Character';
import { CharacterSkills } from '../types/Skills';
import { openDatabase as openSharedDatabase } from '../../../shared/utils/StorageSchema';
import { RACES } from '../data/Races';
import { allMonsterRaces } from '../data/Roster';
import { CLASSES } from '../data/Classes';
import { PROFESSIONS } from '../data/Professions';
import { BACKGROUNDS } from '../data/Backgrounds';
import { assignStartingEquipment, addStartingGold } from './StartingEquipment';
import { calculateTotalExperienceRequired } from './ExperienceSystem';
import { AVATARS } from '../data/Avatars';

/**
 * Resolve a character's portrait to a real avatar with image data.
 *
 * This used to store `{ id: avatarId, name: '', imageData: '' }` behind a "will be set
 * properly" comment that nothing ever honoured. The character builder happened to work
 * because its form supplies a whole `Avatar`; every *programmatic* path did not. Guild
 * hires asked for `'hire_default'` — an id no avatar has — so they were created with empty
 * image data and rendered as a blank square.
 *
 * Falls back through: the exact id, then any portrait matching the race, then the first one
 * in the catalogue. A character always ends up with something to show.
 *
 * The fallback is chosen from the name rather than at random so a given character keeps the
 * same face on every load, and two hires of the same race still look different.
 */
const resolveAvatar = (avatarId: string, raceId: string, name: string): Avatar => {
    const exact = AVATARS.find(avatar => avatar.id === avatarId);
    if (exact) return exact;

    const forRace = AVATARS.filter(avatar => avatar.category === raceId);

    /*
     * Several player races (gnome, dragonborn, tiefling) have no portraits of their own, and
     * a plain "anything in the catalogue" fallback would hand them a zombie. Player races
     * fall back to the other player portraits; monster races to the monster ones.
     */
    const isMonsterRace = allMonsterRaces().some(race => race.id === raceId);
    const pool = AVATARS.filter(avatar =>
        isMonsterRace ? avatar.category === 'monster' : avatar.category !== 'monster');

    const candidates = forRace.length > 0 ? forRace : (pool.length > 0 ? pool : AVATARS);

    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;

    return candidates[hash % candidates.length];
};

/**
 * Repair a portrait read back from storage.
 *
 * Fixing `createBaseCharacter` stopped *new* characters being created without image data,
 * but did nothing for the ones already saved — a party hired before that fix still had an
 * empty `imageData` on disk and still rendered blank. Repairing on read migrates them in
 * place with no separate migration pass to run or to keep idempotent.
 *
 * An avatar that already has image data is returned untouched, so a character whose
 * portrait was chosen deliberately in the builder keeps it.
 */
const repairAvatar = (avatar: Avatar | undefined, raceId: string, name: string): Avatar =>
    avatar && avatar.imageData
        ? avatar
        : resolveAvatar(avatar?.id ?? '', raceId, name);

const STORAGE_KEY = 'adventures_characters';
const CHARACTERS_STORE = 'characters';

// A character as persisted: the Date fields round-trip through storage as strings.
type SerializedCharacter = Omit<Character, 'createdAt' | 'updatedAt'> & {
    createdAt: string;
    updatedAt: string;
};

export class CharacterStorage {
    private static db: IDBDatabase | null = null;
    private static opening: Promise<void> | null = null;

    /**
     * Open the **shared** connection, and open it lazily.
     *
     * This used to call `indexedDB.open('AdventuresDB', 1)` with an upgrade handler of
     * its own — the one store that never moved onto `StorageSchema`, whose whole purpose
     * is that a database has one version shared by every store in it. The schema is at
     * version 2, so whichever opened first decided the outcome:
     *
     *   - characters first: the database is created at 1, the shared open upgrades it to
     *     2, everything works, and nobody notices there was a race.
     *   - the shared connection first: this open fails with a `VersionError`, `onerror`
     *     **resolves rather than rejects**, `db` stays null, and every read and write
     *     silently goes to localStorage instead — a second copy of the roster that
     *     nothing else in the game can see.
     *
     * `useGameSession.load` asks for parties and characters in the same `Promise.all`,
     * so the two opens genuinely race. Found by a test for something else entirely:
     * saving a character and reading it back returned nothing.
     *
     * Lazy as well as shared, which is the other half. Every method below already falls
     * back to localStorage when `db` is null, and *not having been initialised yet* is
     * indistinguishable from *IndexedDB is unavailable* — the fault `EntityStore` was
     * factored out to avoid, still living here.
     */
    static async initialize(): Promise<void> {
        if (this.db) return;

        this.opening = this.opening ?? (async () => {
            this.db = await openSharedDatabase();
            if (!this.db) {
                console.warn('IndexedDB unavailable; characters fall back to localStorage');
                return;
            }

            await this.rescueFromFallback();
        })();

        await this.opening;
    }

    /**
     * Bring back characters that were written to the localStorage fallback.
     *
     * Not a courtesy. Every returning player’s roster was in there, and here is the
     * chain that put it there — each link reasonable, the whole thing silent:
     *
     *   1. This class opened `AdventuresDB` at **version 1** with an upgrade handler of
     *      its own, never having moved onto `StorageSchema`.
     *   2. `StorageSchema` went to **version 2** when parties, sessions and worlds
     *      arrived. A database has one version shared by every store in it.
     *   3. So on the second run of the app, `indexedDB.open(name, 1)` against a
     *      version-2 database failed with a `VersionError`.
     *   4. `onerror` **resolved rather than rejected**, leaving `db` null.
     *   5. Every read and write then went to localStorage, which worked perfectly and
     *      said nothing.
     *
     * Sharing the connection fixed the cause and **took the roster away**, because the
     * characters were all in the place the game had stopped looking: a party of six came
     * back as `0 / 6` with the map, the town and the day still exactly right. Reported
     * as *the only available game did not load*.
     *
     * Only ever *adds*. A character already in the database wins, because it is the one
     * that has been played with since — and the fallback copy could be months stale.
     */
    private static async rescueFromFallback(): Promise<void> {
        try {
            const stranded = this.getCharactersFromLocalStorage();
            if (stranded.length === 0) return;

            const held = new Set((await this.readAll()).map(one => one.id));
            const missing = stranded.filter(one => !held.has(one.id));
            if (missing.length === 0) return;

            for (const character of missing) {
                await this.writeOne(character);
            }

            console.log(`🛟 Recovered ${missing.length} character(s) from the old store.`);
        } catch (error) {
            /* A rescue that throws must not stop the game opening. */
            console.error('Failed to recover characters from the fallback:', error);
        }
    }

    /** Straight read of the object store. Used by the rescue, which runs before `db` is public. */
    private static readAll(): Promise<Character[]> {
        return new Promise((resolve, reject) => {
            if (!this.db) { resolve([]); return; }

            const transaction = this.db.transaction([CHARACTERS_STORE], 'readonly');
            const request = transaction.objectStore(CHARACTERS_STORE).getAll();

            request.onsuccess = () => resolve(
                (request.result as SerializedCharacter[]).map(CharacterStorage.deserializeCharacter));
            request.onerror = () => reject(request.error);
        });
    }

    /** Straight write, for the same reason. */
    private static writeOne(character: Character): Promise<void> {
        return new Promise((resolve, reject) => {
            if (!this.db) { resolve(); return; }

            const transaction = this.db.transaction([CHARACTERS_STORE], 'readwrite');
            const request = transaction.objectStore(CHARACTERS_STORE).put(character);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    static async saveCharacter(character: Character): Promise<void> {
        await this.initialize();
        character.updatedAt = new Date();

        if (this.db) {
            return new Promise((resolve, reject) => {
                const transaction = this.db!.transaction([CHARACTERS_STORE], 'readwrite');
                const store = transaction.objectStore(CHARACTERS_STORE);
                const request = store.put(character);

                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        } else {
            // Fallback to localStorage
            const characters = this.getCharactersFromLocalStorage();
            const existingIndex = characters.findIndex(c => c.id === character.id);

            if (existingIndex >= 0) {
                characters[existingIndex] = character;
            } else {
                characters.push(character);
            }

            localStorage.setItem(STORAGE_KEY, JSON.stringify(characters));
        }
    }

    static async getAllCharacters(): Promise<Character[]> {
        await this.initialize();

        if (this.db) {
            return new Promise((resolve, reject) => {
                const transaction = this.db!.transaction([CHARACTERS_STORE], 'readonly');
                const store = transaction.objectStore(CHARACTERS_STORE);
                const request = store.getAll();

                request.onsuccess = () => {
                    const characters = request.result.map(this.deserializeCharacter);
                    resolve(characters);
                };
                request.onerror = () => reject(request.error);
            });
        } else {
            // Fallback to localStorage
            return this.getCharactersFromLocalStorage();
        }
    }

    static async getCharacterById(id: string): Promise<Character | null> {
        await this.initialize();

        if (this.db) {
            return new Promise((resolve, reject) => {
                const transaction = this.db!.transaction([CHARACTERS_STORE], 'readonly');
                const store = transaction.objectStore(CHARACTERS_STORE);
                const request = store.get(id);

                request.onsuccess = () => {
                    const character = request.result ? this.deserializeCharacter(request.result) : null;
                    resolve(character);
                };
                request.onerror = () => reject(request.error);
            });
        } else {
            // Fallback to localStorage
            const characters = this.getCharactersFromLocalStorage();
            return characters.find(c => c.id === id) || null;
        }
    }

    static async deleteCharacter(id: string): Promise<void> {
        await this.initialize();

        if (this.db) {
            return new Promise((resolve, reject) => {
                const transaction = this.db!.transaction([CHARACTERS_STORE], 'readwrite');
                const store = transaction.objectStore(CHARACTERS_STORE);
                const request = store.delete(id);

                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        } else {
            // Fallback to localStorage
            const characters = this.getCharactersFromLocalStorage();
            const filteredCharacters = characters.filter(c => c.id !== id);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(filteredCharacters));
        }
    }

    static async searchCharacters(query: string): Promise<Character[]> {
        const allCharacters = await this.getAllCharacters();
        const searchTerm = query.toLowerCase();

        return allCharacters.filter(character =>
            character.name.toLowerCase().includes(searchTerm) ||
            character.race.name.toLowerCase().includes(searchTerm) ||
            character.characterClass.name.toLowerCase().includes(searchTerm) ||
            character.profession.name.toLowerCase().includes(searchTerm) ||
            character.background.name.toLowerCase().includes(searchTerm)
        );
    }

    static async duplicateCharacter(id: string, newName?: string): Promise<Character | null> {
        const original = await this.getCharacterById(id);
        if (!original) return null;

        const duplicate: Character = {
            ...original,
            id: `char_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            name: newName || `${original.name} (Copy)`,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        await this.saveCharacter(duplicate);
        return duplicate;
    }

    static createBaseCharacter(
        name: string,
        controlType: ControlType,
        raceId: string,
        classId: string,
        professionId: string,
        backgroundId: string,
        avatarId: string
    ): Character {
        const race = RACES.find(r => r.id === raceId) || allMonsterRaces().find(r => r.id === raceId);
        const characterClass = CLASSES.find(c => c.id === classId);
        const profession = PROFESSIONS.find(p => p.id === professionId);
        const background = BACKGROUNDS.find(b => b.id === backgroundId);

        if (!race || !characterClass || !profession || !background) {
            throw new Error('Invalid character configuration');
        }

        // Calculate starting attributes (base 1 + race modifiers)
        const baseAttributes: CharacterAttributes = {
            strength: 1,
            dexterity: 1,
            constitution: 1,
            intuition: 1,
            knowledge: 1,
            charisma: 1
        };

        // Apply race modifiers
        const attributes: CharacterAttributes = {
            strength: baseAttributes.strength + (race.attributeModifiers.strength || 0),
            dexterity: baseAttributes.dexterity + (race.attributeModifiers.dexterity || 0),
            constitution: baseAttributes.constitution + (race.attributeModifiers.constitution || 0),
            intuition: baseAttributes.intuition + (race.attributeModifiers.intuition || 0),
            knowledge: baseAttributes.knowledge + (race.attributeModifiers.knowledge || 0),
            charisma: baseAttributes.charisma + (race.attributeModifiers.charisma || 0)
        };

        // Apply background bonuses
        if (background.skillBonuses) {
            const bonusEntries = Object.entries(background.skillBonuses) as Array<
                [keyof CharacterAttributes, number | undefined]
            >;
            bonusEntries.forEach(([attr, bonus]) => {
                if (bonus && attr in attributes) {
                    attributes[attr] += bonus;
                }
            });
        }

        // Initialize skills (all untrained initially, modified by class/background)
        let skills: CharacterSkills = {};

        // Apply class skill bonuses first
        if (characterClass.id) {
            skills = this.applyClassSkillBonuses(skills, characterClass.id);
        }

        // Apply background skill bonuses
        if (background.id) {
            skills = this.applyBackgroundSkillBonuses(skills, background.id);
        }

        const character: Character = {
            id: `char_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            name,
            controlType,
            level: 1,
            attributes,
            skills,
            currentHealth: 0, // Will be calculated
            maxHealth: 0, // Will be calculated
            race,
            characterClass,
            profession,
            background,
            avatar: resolveAvatar(avatarId, raceId, name),
            equipment: {}, // Empty equipment
            inventory: {
                capacity: calculateCarryingCapacity({ attributes } as Character),
                items: []
            },
            experience: 0,
            nextLevelExperience: calculateTotalExperienceRequired(2), // Experience needed to reach level 2
            availableAttributePoints: 0, // Characters start with 0 available points
            createdAt: new Date(),
            updatedAt: new Date()
        };

        // Calculate health
        character.maxHealth = calculateHealth(character);
        character.currentHealth = character.maxHealth;

        /*
         * And whatever their class walks in knowing.
         *
         * Ids rather than records, because a spell is an authored asset a player may edit;
         * a copy would keep casting the version it was copied from. Left absent rather than
         * set to `[]` for a class with no list, so "knows nothing" and "was made before
         * magic existed" stay the same thing — which is what makes the field safe to add.
         */
        if (characterClass.startingSpells?.length) {
            character.knownSpells = [...characterClass.startingSpells];
        }

        // Assign starting equipment based on class, profession, and background
        const characterWithEquipment = assignStartingEquipment(character, characterClass, profession, background);

        // Add starting gold from profession
        const finalCharacter = addStartingGold(characterWithEquipment, profession);

        return finalCharacter;
    }

    private static getCharactersFromLocalStorage(): Character[] {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (!stored) return [];

            const characters = JSON.parse(stored);
            return characters.map(this.deserializeCharacter);
        } catch (error) {
            console.error('Failed to load characters from localStorage:', error);
            return [];
        }
    }

    private static deserializeCharacter(data: SerializedCharacter): Character {
        return {
            ...data,
            // Characters saved before portraits were resolved properly carry empty image
            // data. Repairing on read fixes them without a migration pass — every read path
            // goes through here, and the resolver is pure so the same face comes back.
            avatar: repairAvatar(data.avatar, data.race?.id ?? 'human', data.name),
            createdAt: new Date(data.createdAt),
            updatedAt: new Date(data.updatedAt)
        };
    }

    static async exportCharacters(): Promise<string> {
        const characters = await this.getAllCharacters();
        return JSON.stringify(characters, null, 2);
    }

    static async importCharacters(jsonData: string): Promise<number> {
        try {
            const characters: Character[] = JSON.parse(jsonData);
            let importedCount = 0;

            for (const character of characters) {
                // Generate new ID to avoid conflicts
                character.id = `char_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                character.updatedAt = new Date();

                await this.saveCharacter(character);
                importedCount++;
            }

            return importedCount;
        } catch (error) {
            console.error('Failed to import characters:', error);
            throw new Error('Invalid character data format');
        }
    }

    /**
     * Apply class-specific skill bonuses to character skills
     */
    private static applyClassSkillBonuses(skills: CharacterSkills, classId: string): CharacterSkills {
        const updatedSkills = { ...skills };

        switch (classId) {
            case 'fighter':
                updatedSkills.melee_weapons = updatedSkills.melee_weapons || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.melee_weapons.level = Math.min(
                    updatedSkills.melee_weapons.level + 1,
                    25
                );

                updatedSkills.shields = updatedSkills.shields || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.shields.level = Math.min(
                    updatedSkills.shields.level + 1,
                    25
                );
                break;

            case 'rogue':
                updatedSkills.stealth = updatedSkills.stealth || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.stealth.level = Math.min(
                    updatedSkills.stealth.level + 1,
                    25
                );

                updatedSkills.sleight_of_hand = updatedSkills.sleight_of_hand || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.sleight_of_hand.level = Math.min(
                    updatedSkills.sleight_of_hand.level + 1,
                    25
                );
                break;

            /* A ranger sets out with a longbow, and now has the skill it is rolled with. */
            case 'ranger':
                updatedSkills.ranged_weapons = updatedSkills.ranged_weapons || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.ranged_weapons.level = Math.min(
                    updatedSkills.ranged_weapons.level + 1,
                    25
                );

                updatedSkills.survival = updatedSkills.survival || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.survival.level = Math.min(
                    updatedSkills.survival.level + 1,
                    25
                );
                break;

            case 'wizard':
                updatedSkills.arcana = updatedSkills.arcana || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.arcana.level = Math.min(
                    updatedSkills.arcana.level + 1,
                    25
                );

                updatedSkills.investigation = updatedSkills.investigation || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.investigation.level = Math.min(
                    updatedSkills.investigation.level + 1,
                    25
                );
                break;

            // Add more classes as needed
            default:
                break;
        }

        return updatedSkills;
    }

    /**
     * Apply background-specific skill bonuses to character skills
     */
    private static applyBackgroundSkillBonuses(skills: CharacterSkills, backgroundId: string): CharacterSkills {
        const updatedSkills = { ...skills };

        switch (backgroundId) {
            case 'soldier':
                updatedSkills.athletics = updatedSkills.athletics || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.athletics.level = Math.min(
                    updatedSkills.athletics.level + 1,
                    25
                );

                updatedSkills.intimidation = updatedSkills.intimidation || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.intimidation.level = Math.min(
                    updatedSkills.intimidation.level + 1,
                    25
                );
                break;

            case 'scholar':
                updatedSkills.investigation = updatedSkills.investigation || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.investigation.level = Math.min(
                    updatedSkills.investigation.level + 1,
                    25
                );

                updatedSkills.history = updatedSkills.history || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.history.level = Math.min(
                    updatedSkills.history.level + 1,
                    25
                );
                break;

            case 'criminal':
                updatedSkills.stealth = updatedSkills.stealth || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.stealth.level = Math.min(
                    updatedSkills.stealth.level + 1,
                    25
                );

                updatedSkills.sleight_of_hand = updatedSkills.sleight_of_hand || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.sleight_of_hand.level = Math.min(
                    updatedSkills.sleight_of_hand.level + 1,
                    25
                );
                break;

            case 'noble':
                updatedSkills.persuasion = updatedSkills.persuasion || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.persuasion.level = Math.min(
                    updatedSkills.persuasion.level + 1,
                    25
                );

                updatedSkills.history = updatedSkills.history || { level: 0, bonus: 0, experience: 0 };
                updatedSkills.history.level = Math.min(
                    updatedSkills.history.level + 1,
                    25
                );
                break;

            // Add more backgrounds as needed
            default:
                break;
        }

        return updatedSkills;
    }
}
