/**
 * What this game makes of the engine's catalog of looks (`src/shared/customization`).
 *
 * The catalog says everything that can be changed about somebody, for any game. Here is what this
 * one adds or wants otherwise: the usual looks of its races where its own drawings had them already
 * (`sprites/data/Races.ts`), a few words that suit it better, and how chance goes about strangers.
 * It is a file of the catalog like the others and read after them; the engine is given the same text
 * (`customizationText`), or a face that was made here would be another one there.
 */

import { Catalog, Json, Traits } from '../../../shared/customization';
import { CATALOG_FILES } from '../../../shared/customization/catalog/files';
import { Appearance } from '../types/Appearance';

/** Seldom is still there: the player can choose everything that chance leaves out. */
const never = (...ids: string[]): Record<string, false> => Object.fromEntries(ids.map(id => [id, false as const]));

export const GAME_CUSTOMIZATION: { [key: string]: Json } = {
    categories: [
        {
            category: { id: 'general', text: 'Who they are, and starting points for all the rest.' },
            groups: [{ id: 'person', text: 'Age shows in the face, the hair and how they stand.' }]
        },
        {
            category: { id: 'skin' },
            groups: [{ id: 'condition', text: 'What the road leaves on somebody. It stays until you take it away here.' }]
        },
        {
            category: { id: 'species', text: 'What only their people have.' }
        },
        {
            category: { id: 'expression', text: 'How the face rests when nothing happens.' }
        }
    ],
    /* The races as this game has drawn them since long before anybody could choose. */
    change: {
        'hair.color': {
            for: [
                { species: ['human'], sex: 'female', default: '#7a3b1f' },
                { species: ['elf'], sex: 'male', default: '#d8d4c4' },
                { species: ['dwarf'], sex: 'female', default: '#b5542a' },
                { species: ['halfling'], sex: 'female', default: '#6a3e20' },
                { species: ['fenhorn'], sex: 'female', default: '#5a3a22' }
            ]
        },
        'hair.style': {
            for: [
                { species: ['elf'], sex: 'male', default: 'ponytail' },
                { species: ['orc'], sex: 'male', default: 'mohawk' }
            ]
        },
        'hair.mustache': { for: [{ species: ['gnome'], sex: 'male', default: 'natural' }] },
        'hair.goatee': { for: [{ species: ['gnome'], sex: 'male', default: 'pointed' }] }
    },
    lists: {
        /* Nobody has a gun here. */
        designs: [{ id: 'scarBullet', name: 'Arrow scar', kind: 'scar' }]
    },
    random: {
        /* Nobody is met bleeding: wounds are what happens in play. */
        ...never('skin.wounds', 'skin.blood', 'skin.mud', 'skin.bruises'),
        /* And an eye of brass and glass is a story of its own, not something that half a town has. */
        'eyes.effect': { weights: { mechanical: 0, starry: 0.2 } }
    }
};

/** The same as text, for the engine: it reads it after its own files. */
export const customizationText = (): string => JSON.stringify(GAME_CUSTOMIZATION);

let read: Catalog | null = null;

/** All that can be chosen in this game. Read when it is first asked for: a run of old characters never needs it. */
export const customization = (): Catalog => (read ??= new Catalog([...CATALOG_FILES, GAME_CUSTOMIZATION]));

/** What was worked out about an appearance, by race and sex. An appearance is never changed, only replaced. */
const known = new WeakMap<Appearance, Map<string, Traits>>();

/** Every adjustment of somebody with its value, or null for whoever is of no race that can be made. */
export const traitsOf = (raceId: string, sex: string, appearance: Appearance): Traits | null => {
    const of = `${raceId}/${sex}`;
    const before = known.get(appearance)?.get(of);
    if (before) return before;
    if (!customization().sheet(raceId, sex)) return null;
    const traits = new Traits(customization(), { ...appearance, species: raceId, sex });
    if (!known.has(appearance)) known.set(appearance, new Map());
    known.get(appearance)!.set(of, traits);
    return traits;
};
