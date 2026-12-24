/**
 * Which spells the game is currently drawing from.
 *
 * The twin of `character-builder/data/Roster.ts`, and it exists for the same reason, which that
 * module argues at length: the readers are pure synchronous functions called from deep inside
 * resolution — a cast, a monster's decision, an item's use — where there is no opportunity to
 * await a database and no caller in a position to supply one. One seam, set once at startup
 * after storage has been read, beats an argument threaded through twenty functions to carry a
 * fact that is constant for the lifetime of the page.
 *
 * ## It does not threaten determinism
 *
 * ADR-005 requires a seed to produce the same world every time, and it still does: the
 * catalogue is fixed before the first map is generated and does not change while the app runs.
 * A player **editing** a spell changes the game, which is the feature rather than a bug in it —
 * the same class of change as editing a monster or adding a room design.
 */

import { Spell } from '../types/Spell';
import { Character } from '../../character-builder/types/Character';
import { BUILT_IN_SPELLS } from './BuiltInSpells';

const byId = (spells: Spell[]): Spell[] =>
    [...spells].sort((a, b) => a.id.localeCompare(b.id));

let catalogue: Spell[] = byId(BUILT_IN_SPELLS);

/**
 * Replace the catalogue. Called once, at startup, with whatever storage holds.
 *
 * An empty list is ignored rather than honoured. A storage read that comes back with nothing is
 * far likelier to be a failure than a player who deleted every spell, and a game with no magic
 * in it is a worse answer to that than the shipped catalogue.
 */
export const setSpellbook = (spells: Spell[]): void => {
    if (spells.length === 0) return;
    catalogue = byId(spells);
};

/** Every spell the game may draw on, in canonical order. */
export const spellbook = (): Spell[] => catalogue;

/** A spell by id, or undefined. */
export const spellById = (id: string): Spell | undefined =>
    catalogue.find(spell => spell.id === id);

/** The spells named by a list of ids, in catalogue order. */
export const knownSpells = (ids: string[] | undefined): Spell[] => {
    if (!ids || ids.length === 0) return [];
    const wanted = new Set(ids);
    return catalogue.filter(spell => wanted.has(spell.id));
};

/**
 * What this character can cast.
 *
 * `knownSpells` **absent** falls back to whatever their class begins knowing; an empty
 * array means they genuinely know nothing. The distinction is what makes the field safe to
 * have added: every character saved before magic existed was written without it, and a
 * wizard who had to be re-rolled to learn magic would be a migration nobody asked for.
 *
 * The same shape as focus, and for the same reason — absent means *the default for what you
 * are*, not *nothing*.
 */
export const spellsFor = (character: Character): Spell[] => {
    /*
     * A monster casts what it **is**, not what its class rolled.
     *
     * A spawned creature is given a random class, so a kobold shaman whose spells came from
     * its class would be a shaman only when the dice agreed. Race first, then the character
     * record, then the class — and a race with spells wins, because that is the whole of
     * what makes it that creature.
     *
     * *Wins* rather than *replaces*: a creature that trained in its class — a Kobold Shaman
     * Sorcerer, as `trainMonster` names it — knows its race's spells **and** its own list.
     * For every other monster its own list is its race's, so the union is the same thing.
     */
    if (character.race?.knownSpells?.length) {
        return knownSpells([...character.race.knownSpells, ...(character.knownSpells ?? [])]);
    }

    /*
     * An **empty** list means two different things depending on what you are.
     *
     * For a monster it means *nothing*, deliberately and load-bearingly: `createMonster`
     * writes `[]` precisely to stop a creature casting the class list it was handed at
     * random, which is what had giant rats throwing fire bolts.
     *
     * For a **player character** nothing in the game can produce an empty list on
     * purpose. `createBaseCharacter` leaves the field absent for a class with no spells
     * and copies the list for a class with them; `scribe` and `learnOffered` both write
     * the existing spells plus one. So an empty array on a player character is always a
     * fossil of an older build — reported as *"Warlock appears to have no spells, may be
     * due to having an older save"*, which was exactly right.
     *
     * Treating it as *unset* repairs those saves without a migration, and without
     * touching the meaning the monster path depends on.
     */
    const fossil = character.controlType !== 'monster'
        && character.knownSpells?.length === 0;

    const own = fossil ? undefined : character.knownSpells;

    return knownSpells(own ?? character.characterClass?.startingSpells);
};
