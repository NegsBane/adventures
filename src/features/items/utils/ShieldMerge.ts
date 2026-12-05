/**
 * One-time migration: the five shields that were in the catalogue twice.
 *
 * `Wooden Shield`, `Round Shield`, `Kite Shield`, `Tower Shield` and `Spiked Shield` each had
 * two entries — one in the weapon block (ids 127–131) and one in the armour block. The weapon
 * copies were miscategorised with no `armorValue`, which is why equipping a kite shield did
 * nothing; that was corrected in place on 2026-09-21, leaving two working entries with the
 * same name and slightly different numbers in every shop and editor list.
 *
 * ## Why this needs a migration rather than a delete
 *
 * An inventory stores **ids**. Deleting `129` from the catalogue would empty the pack of any
 * save holding one: `find` returns nothing, the row draws as blank, and the weight it was
 * counting toward encumbrance silently disappears. So the id has to be rewritten wherever it
 * appears *before* the entry can go.
 *
 * Three places hold an item id: a character's `inventory.items`, a character's `equipment`,
 * and the item catalogue itself. All three are rewritten here, in that order — the catalogue
 * last, so a failure partway leaves ids that still resolve.
 *
 * ## Idempotent, and safe to run against a fresh install
 *
 * A save with none of the old ids is untouched, and a second run finds nothing to do. The flag
 * is a convenience rather than the correctness argument: the migration is a no-op when there
 * is nothing to migrate, which is the property worth having.
 */

import { Item } from '../types/Item';
import { Character, EquipmentSlot } from '../../character-builder/types/Character';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { EnhancedItemStorage } from './EnhancedItemStorage';

const MIGRATION_FLAG_KEY = 'adventures_shield_merge_v1';

/**
 * Old id → the entry it is merged into.
 *
 * The **armour-block** entry is kept in every case, because it is the one with a price and the
 * one the shops were already selling. The weapon-block copy is the accident.
 */
export const SHIELD_MERGES: Record<string, string> = {
    '127': '161', // Wooden Shield
    '128': '150', // Round Shield
    '129': '152', // Kite Shield
    '130': '153', // Tower Shield
    '131': '167'  // Spiked Shield
};

export interface ShieldMergeResult {
    /** Characters whose pack or hands held one. */
    charactersChanged: number;
    /** Catalogue entries removed. */
    entriesRemoved: number;
    /** Ids rewritten, oldest first, for the log. */
    rewritten: string[];
}

export const hasRunShieldMerge = (): boolean => {
    try {
        return localStorage.getItem(MIGRATION_FLAG_KEY) === 'done';
    } catch {
        /* Private browsing, or a storage quota. Running twice is harmless. */
        return false;
    }
};

const markRun = (): void => {
    try {
        localStorage.setItem(MIGRATION_FLAG_KEY, 'done');
    } catch {
        /* Not being able to remember is not a reason to refuse. */
    }
};

/** Rewrite one character's pack and hands. Returns null when nothing changed. */
const rewriteCharacter = (character: Character): Character | null => {
    let touched = false;

    /*
     * Stacks merge rather than doubling up.
     *
     * A character holding both a `129` and a `152` ends with one entry of two, not two entries
     * of one — the whole point of the merge is that they are the same shield.
     */
    const byId = new Map<string, number>();
    (character.inventory?.items ?? []).forEach(slot => {
        const id = SHIELD_MERGES[slot.itemId] ?? slot.itemId;
        if (id !== slot.itemId) touched = true;
        byId.set(id, (byId.get(id) ?? 0) + slot.quantity);
    });

    const equipment = { ...(character.equipment ?? {}) };
    (Object.keys(equipment) as EquipmentSlot[]).forEach(slot => {
        const held = equipment[slot];
        if (!held) return;
        const merged = SHIELD_MERGES[held];
        if (!merged) return;

        equipment[slot] = merged;
        touched = true;
    });

    if (!touched) return null;

    return {
        ...character,
        equipment,
        inventory: {
            ...(character.inventory ?? { items: [] }),
            items: [...byId].map(([itemId, quantity]) => ({ itemId, quantity }))
        }
    };
};

/**
 * Rewrite every reference, then drop the duplicates.
 *
 * Reports what it did rather than logging, so the caller decides whether anybody should hear
 * about it — the same shape `migrateCharacterRaceModifiers` uses.
 */
export const mergeDuplicateShields = async (): Promise<ShieldMergeResult> => {
    const result: ShieldMergeResult = {
        charactersChanged: 0,
        entriesRemoved: 0,
        rewritten: []
    };

    const characters = await CharacterStorage.getAllCharacters();

    for (const character of characters) {
        const rewritten = rewriteCharacter(character);
        if (!rewritten) continue;

        await CharacterStorage.saveCharacter(rewritten);
        result.charactersChanged += 1;
    }

    const items: Item[] = await EnhancedItemStorage.loadItemsWithValidation();
    const survivors = items.filter(item => !SHIELD_MERGES[item.id]);

    if (survivors.length !== items.length) {
        result.entriesRemoved = items.length - survivors.length;
        result.rewritten = items
            .filter(item => SHIELD_MERGES[item.id])
            .map(item => `${item.id} → ${SHIELD_MERGES[item.id]}`);

        await EnhancedItemStorage.saveItems(survivors);
    }

    markRun();
    return result;
};

/** One line, and only when something happened. */
export const logShieldMergeResult = (result: ShieldMergeResult): void => {
    if (result.entriesRemoved === 0 && result.charactersChanged === 0) return;

    console.log(
        `🛡️ Merged ${result.entriesRemoved} duplicate shields `
        + `(${result.rewritten.join(', ')}); `
        + `${result.charactersChanged} character(s) had one.`
    );
};
