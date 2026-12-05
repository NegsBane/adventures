/**
 * The monster races the game ships with.
 *
 * ## One source: `public/assets/races.json`
 *
 * Three hundred-odd races, which (when there were ninety) used to be written here as a TypeScript table and generated into the
 * asset file — with a third copy in the editor, synced back over it. The asset file is the
 * roster now: the editor writes it in place, the game fetches it, and this module imports it
 * for everything that needs the roster synchronously (map generation, tests). The playable
 * races are not in it — they are `Races.ts`, and have only ever been there.
 */

import { Race } from '../types/Character';
import roster from '../../../../public/assets/races.json';

export const MONSTER_RACES: Race[] = roster as Race[];

/**
 * The races in one category.
 *
 * `world/utils/EncounterTables.ts` does the same job for the generator and filters on the
 * field directly, which is the pattern this follows.
 */
export const getMonsterRacesByCategory = (category: string): Race[] =>
    MONSTER_RACES.filter(race => race.category === category);

/** Every category the roster actually contains, in the order first met. */
export const getMonsterRaceCategories = (): string[] => [
    ...new Set(MONSTER_RACES
        .map(race => race.category)
        .filter((category): category is string => category !== undefined))
];
