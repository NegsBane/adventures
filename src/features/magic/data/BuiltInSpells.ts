/**
 * The spells that ship with the game.
 *
 * ## One source: `public/assets/spells.json`
 *
 * This was a TypeScript table the asset file was generated from, and the editor kept a third
 * copy it synced back over the asset. Now the asset file is the spell book: the editor writes
 * it in place and this module imports it, for tests, for the fallback when the runtime fetch
 * fails, and for the editor's *put it back the way it was*. The design notes that used to sit
 * beside each spell are in `docs/Catalogue-Notes.md`.
 */

import { Spell } from '../types/Spell';
import spells from '../../../../public/assets/spells.json';

export const BUILT_IN_SPELLS: Spell[] = spells as Spell[];

export const BUILT_IN_SPELL_IDS = new Set(BUILT_IN_SPELLS.map(spell => spell.id));

/**
 * Which shipped spells a list is missing.
 *
 * Matched on id alone: an edited spell has the same id and must not be overwritten by the
 * version it was edited from.
 */
export const missingBuiltInSpells = (existing: Spell[]): Spell[] => {
    const have = new Set(existing.map(spell => spell.id));
    return BUILT_IN_SPELLS.filter(spell => !have.has(spell.id));
};

/**
 * The spell as the file held it when this module loaded — the editor's *put it back the way
 * it was*, which now means *as last saved*.
 */
export const shippedSpell = (id: string): Spell | undefined =>
    BUILT_IN_SPELLS.find(spell => spell.id === id);
