/**
 * One-time migration: reconcile saved characters with corrected race data.
 *
 * Racial attributeModifiers are baked into a character's attributes when it is
 * created (see CharacterStorage.createBaseCharacter), and a snapshot of the Race
 * object is stored on the character itself. A batch script previously inflated
 * every monster race modifier by +4, so any character created while that data was
 * live carries inflated attributes, max health and carrying capacity.
 *
 * Rather than assuming a fixed offset, this compares the race snapshot stored on
 * each character against the current canonical race data and removes exactly the
 * difference. That means:
 *   - attribute points allocated on level-up are left untouched,
 *   - characters created with correct data are not modified,
 *   - running it a second time is a no-op, because the snapshot is refreshed.
 */

import {
    Character,
    CharacterAttributes,
    Race,
    calculateHealth,
    calculateCarryingCapacity
} from '../types/Character';
import { RACES } from '../data/Races';
import { allMonsterRaces } from '../data/Roster';
import { CharacterStorage } from './CharacterStorage';

const MIGRATION_FLAG_KEY = 'adventures_race_modifier_migration_v1';

const ATTRIBUTE_KEYS: Array<keyof CharacterAttributes> = [
    'strength',
    'dexterity',
    'constitution',
    'intuition',
    'knowledge',
    'charisma'
];

export interface CharacterMigrationChange {
    id: string;
    name: string;
    raceId: string;
    attributeDeltas: Partial<Record<keyof CharacterAttributes, number>>;
    oldMaxHealth: number;
    newMaxHealth: number;
    oldCapacity: number;
    newCapacity: number;
}

export interface RaceModifierMigrationResult {
    ran: boolean;
    inspected: number;
    changed: number;
    unknownRaces: string[];
    changes: CharacterMigrationChange[];
    errors: string[];
}

export const findCanonicalRace = (raceId: string): Race | undefined =>
    RACES.find(r => r.id === raceId) || allMonsterRaces().find(r => r.id === raceId);

/**
 * Correct one character, in place, and say what changed; null when nothing had to. Apart from the
 * storage, so that characters read from a backup file can have it before they are stored.
 */
export const correctRaceModifiers = (character: Character, canonicalRace: Race): CharacterMigrationChange | null => {
    const storedRace = character.race;

    // Difference between what was baked in and what the race grants now.
    const attributeDeltas: Partial<Record<keyof CharacterAttributes, number>> = {};
    let needsUpdate = false;

    for (const key of ATTRIBUTE_KEYS) {
        const storedModifier = storedRace.attributeModifiers?.[key] || 0;
        const canonicalModifier = canonicalRace.attributeModifiers[key] || 0;
        const delta = storedModifier - canonicalModifier;
        if (delta !== 0) {
            attributeDeltas[key] = delta;
            needsUpdate = true;
        }
    }

    if (!needsUpdate) return null;

    const oldMaxHealth = character.maxHealth;
    const oldCapacity = character.inventory.capacity;

    for (const key of ATTRIBUTE_KEYS) {
        const delta = attributeDeltas[key];
        if (delta) {
            character.attributes[key] -= delta;
        }
    }

    // Refresh the snapshot so a second run sees zero deltas.
    character.race = canonicalRace;

    // These are derived from attributes at creation time, so recompute them
    // the same way createBaseCharacter does.
    character.maxHealth = calculateHealth(character);
    character.currentHealth = Math.min(character.currentHealth, character.maxHealth);
    character.inventory.capacity = calculateCarryingCapacity(character);

    return {
        id: character.id,
        name: character.name,
        raceId: canonicalRace.id,
        attributeDeltas,
        oldMaxHealth,
        newMaxHealth: character.maxHealth,
        oldCapacity,
        newCapacity: character.inventory.capacity
    };
};

export const hasRunRaceModifierMigration = (): boolean => {
    try {
        return localStorage.getItem(MIGRATION_FLAG_KEY) === 'true';
    } catch {
        // Storage unavailable (private mode); treat as not yet run.
        return false;
    }
};

export const migrateCharacterRaceModifiers = async (
    options: { force?: boolean } = {}
): Promise<RaceModifierMigrationResult> => {
    const result: RaceModifierMigrationResult = {
        ran: false,
        inspected: 0,
        changed: 0,
        unknownRaces: [],
        changes: [],
        errors: []
    };

    if (!options.force && hasRunRaceModifierMigration()) {
        return result;
    }

    result.ran = true;

    // Must initialize first: getAllCharacters silently falls back to localStorage
    // when the IndexedDB handle is not open, which would read the wrong store.
    try {
        await CharacterStorage.initialize();
    } catch (error) {
        result.errors.push(`Failed to initialize character storage: ${String(error)}`);
        return result;
    }

    let characters: Character[];
    try {
        characters = await CharacterStorage.getAllCharacters();
    } catch (error) {
        result.errors.push(`Failed to load characters: ${String(error)}`);
        return result;
    }

    result.inspected = characters.length;

    for (const character of characters) {
        try {
            const storedRace = character.race;
            if (!storedRace || !storedRace.id) {
                result.errors.push(`${character.name || character.id}: no race on record`);
                continue;
            }

            const canonicalRace = findCanonicalRace(storedRace.id);
            if (!canonicalRace) {
                result.unknownRaces.push(storedRace.id);
                continue;
            }

            const change = correctRaceModifiers(character, canonicalRace);
            if (!change) continue;

            await CharacterStorage.saveCharacter(character);

            result.changed++;
            result.changes.push(change);
        } catch (error) {
            result.errors.push(`${character.name || character.id}: ${String(error)}`);
        }
    }

    try {
        localStorage.setItem(MIGRATION_FLAG_KEY, 'true');
    } catch {
        // Non-fatal: the migration is idempotent, so it can safely run again.
    }

    return result;
};

/** Logs a readable summary of what the migration did. */
export const logRaceModifierMigrationResult = (result: RaceModifierMigrationResult): void => {
    if (!result.ran) {
        console.log('✅ Race modifier migration already applied, skipping');
        return;
    }

    if (result.changed === 0) {
        console.log(`✅ Race modifier migration: ${result.inspected} character(s) checked, none needed changes`);
    } else {
        console.log(`🔧 Race modifier migration: corrected ${result.changed} of ${result.inspected} character(s)`);
        result.changes.forEach(change => {
            const deltaText = Object.entries(change.attributeDeltas)
                .map(([attr, delta]) => `${attr} ${delta > 0 ? '-' : '+'}${Math.abs(delta as number)}`)
                .join(', ');
            console.log(
                `   • ${change.name} (${change.raceId}): ${deltaText}; ` +
                `HP ${change.oldMaxHealth}→${change.newMaxHealth}, ` +
                `capacity ${change.oldCapacity}→${change.newCapacity}`
            );
        });
    }

    if (result.unknownRaces.length > 0) {
        console.warn('⚠️ Race modifier migration skipped unknown race ids:', [...new Set(result.unknownRaces)]);
    }
    result.errors.forEach(error => console.error('❌ Race modifier migration:', error));
};
