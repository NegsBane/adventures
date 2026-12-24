/**
 * River towns: a settlement on or beside a real river is one; its `river` and `road` traits come
 * from the real rivers and roads; it keeps a boatwright; its river-loving parts are likelier; and
 * a world made before keeps every town exactly as it was.
 */

import { withWaterways, riversideOf, roadsideOf, waterwayTraits, WATERWAYS_VERSION } from '../RiverTowns';
import { createWorld, locationsForRegion } from '../ChunkGeneration';
import { favourFor } from '../SettlementTraits';
import { roadFromRegion } from '../Roads';
import { WorldLocation } from '../../types/World';
import { generateCityLevel, keepsBoatwright, BOATWRIGHT_BESIDE_COAST } from '../../../game-map/data/CityGeneration';
import { createRng } from '../../../../shared/utils/Rng';

const SEED = 20260930;
const newWorld = { seed: SEED, waterways: WATERWAYS_VERSION };
const oldWorld = { seed: SEED };
const towns: WorldLocation[] = Array.from({ length: 49 }, (_, i) => ({ rx: (i % 7) - 3, ry: Math.floor(i / 7) - 3 }))
    .flatMap(({ rx, ry }) => locationsForRegion(rx, ry, SEED)).filter(one => one.kind === 'city');

describe('River towns', () => {
    it('are a world’s from its making, and not an older world’s', () => {
        expect(createWorld({ seed: 'river-towns' }).waterways).toBe(WATERWAYS_VERSION);
        towns.forEach(town => expect(withWaterways(town, oldWorld)).toBe(town));
    });

    it('are the settlements on or beside a river, with the river trait the river gives', () => {
        const riverside = towns.filter(one => riversideOf(one.position, SEED));
        expect(riverside.length).toBeGreaterThan(0);
        riverside.forEach(town => {
            const made = withWaterways(town, newWorld);
            expect(made.river).toBe(riversideOf(town.position, SEED));
            expect(made.traits!.river).toBe(made.river === 'on' ? 5 : 4);
        });
        towns.filter(one => !riversideOf(one.position, SEED)).forEach(town => {
            const made = withWaterways(town, newWorld);
            expect(made.river).toBeUndefined();
            expect(made.traits!.river).toBeLessThanOrEqual(1);
        });
        /* Nothing moves: the same place, the same name. */
        riverside.forEach(town => expect(withWaterways(town, newWorld).position).toEqual(town.position));
    });

    it('take the road trait from the real roads', () => {
        const linked = towns.find(town => [-1, 0].some(dx => [-1, 0].some(dy =>
            ([['east', dx, 0], ['south', 0, dy]] as const).some(([toward, ox, oy]) => {
                const rx = Math.floor(town.position.x / 64) + ox, ry = Math.floor(town.position.y / 64) + oy;
                return roadFromRegion(SEED, rx, ry, toward) !== null;
            }))))!;
        expect(roadsideOf(linked.position, SEED)).toBe('on');
        expect(withWaterways(linked, newWorld).traits!.road).toBe(5);
        expect(waterwayTraits(linked.traits!, undefined, undefined).road).toBeLessThanOrEqual(1);
    });

    it('keep a boatwright: always on a river, half the time beside one', () => {
        const level = generateCityLevel({ rng: createRng('mill'), name: 'Millford', difficulty: 2, sizeId: 'hamlet', biome: 'grassland', river: 'on' });
        expect(level.room.cells.flat().filter(cell => cell.properties?.role === 'boatwright')).toHaveLength(1);
        const seeds = Array.from({ length: 200 }, (_, at) => `ford${at}`);
        const kept = seeds.filter(seed => keepsBoatwright(createRng(seed), undefined, 'beside')).length / seeds.length;
        expect(kept).toBeGreaterThan(BOATWRIGHT_BESIDE_COAST - 0.1);
        expect(kept).toBeLessThan(BOATWRIGHT_BESIDE_COAST + 0.1);
    });

    it('draw the parts that favour a river more often', () => {
        const town = towns[0];
        const dry = waterwayTraits(town.traits!, undefined, 'on');
        const wet = waterwayTraits(town.traits!, 'on', 'on');
        [{ river: 2.4 }, { river: 2.5 }, { river: 2.8 }].forEach(bias => expect(favourFor(wet, bias)).toBeGreaterThan(favourFor(dry, bias)));
        /* And in the towns themselves: the River Dock, the Bridge and the Fulling Mill. */
        const count = (traits: typeof wet) => Array.from({ length: 12 }, (_, at) =>
            generateCityLevel({ rng: createRng(`river${at}`), name: 'Ford', difficulty: 2, sizeId: 'town', biome: 'grassland', traits }))
            .flatMap(level => level.parts).filter(one => ['river_dock', 'bridge', 'fuller'].includes(one.part.id)).length;
        expect(count(wet)).toBeGreaterThan(count(dry));
    });
});
