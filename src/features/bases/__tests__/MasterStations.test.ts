/**
 * A Stronghold's master stations (`utils/Stations.ts`): a third choice of every station, built
 * only at level 5, that gates nothing but makes work at its kind of station faster and adds
 * prestige.
 */

import { masterSpeed, masterStations, MASTER_SPEED, MASTER_TIER } from '../utils/Stations';
import { buildRefusal, buildWorkPerAction } from '../utils/Construction';
import { prestigeParts, MASTER_STATION } from '../utils/Prestige';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { TILE_RECIPES, tileRecipe, materialChoice, isStation, MASTER_EXTRA, stationTierFor } from '../data/TileRecipes';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (prestige: number): Base =>
    ({ ...createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Grassland, worldSeed: 12345, day: 0, bases: [] }), prestige });
const STRONGHOLD_AT = 200;
const KEEP_AT = 110;

describe('Master stations', () => {
    it('are a third choice of every station: the masterwork one with silver and gems, tier 3, at a masterwork station of its kind', () => {
        TILE_RECIPES.filter(isStation).forEach(recipe => {
            const fine = materialChoice(recipe, 'fine')!;
            const master = materialChoice(recipe, 'master')!;
            expect(master.stationTier).toBe(MASTER_TIER);
            const wanted = new Map(fine.consumes.map(({ item, count }) => [item, count]));
            MASTER_EXTRA.forEach(([item, count]) => wanted.set(item, (wanted.get(item) ?? 0) + count));
            /* One line for each material, however many reasons there are to want it. */
            expect(new Map(master.consumes.map(({ item, count }) => [item, count]))).toEqual(wanted);
            expect(master.consumes).toHaveLength(wanted.size);
            expect(master.station).toBe(fine.station);
            expect(stationTierFor(master)).toBe(2);
        });
    });

    it('are built only at a Stronghold', () => {
        const forge = tileRecipe('forge')!;
        const choice = materialChoice(forge, 'master')!;
        expect(buildRefusal({ base: founded(KEEP_AT), depth: 0, position: { x: 3, y: 3 }, choice, recipe: forge })).toMatch(/Master forge wants a Stronghold/i);
        expect(buildRefusal({ base: founded(STRONGHOLD_AT), depth: 0, position: { x: 3, y: 3 }, choice, recipe: forge })).toBeNull();
        /* The masterwork choice is as it was. */
        expect(buildRefusal({ base: founded(15), depth: 0, position: { x: 3, y: 3 }, choice: materialChoice(forge, 'fine')!, recipe: forge })).toBeNull();
    });

    it('make work at their kind of station faster, and only that kind, and add prestige', () => {
        const forge = tileRecipe('forge')!;
        const master = materialChoice(forge, 'master')!;
        let base = founded(STRONGHOLD_AT);
        base = setTile(base, 0, { x: 3, y: 3 }, { state: 'built', built: master.cell, recipe: 'forge', variant: 'master' });
        base = setTile(base, 0, { x: 4, y: 3 }, { state: 'built', built: master.cell, recipe: 'forge', variant: 'master', anchor: '3,3' });
        expect(masterStations(base)).toHaveLength(1);
        const ironDoor = TILE_RECIPES.flatMap(one => one.materials).find(one => one.station === 'forge')!;
        const plank = TILE_RECIPES.flatMap(one => one.materials).find(one => one.station === 'sawmill')!;
        expect(masterSpeed(base, ironDoor)).toBe(MASTER_SPEED);
        expect(masterSpeed(base, plank)).toBe(1);
        const smith = makeCharacter({ id: 's' });
        expect(buildWorkPerAction(smith, ironDoor, base)).toBeCloseTo(buildWorkPerAction(smith, ironDoor, founded(STRONGHOLD_AT)) * MASTER_SPEED);
        expect(prestigeParts(base).find(one => one.what === 'master stations')?.points).toBe(MASTER_STATION);
    });
});
