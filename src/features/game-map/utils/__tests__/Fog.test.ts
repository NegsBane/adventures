/**
 * Where there is fog of war, and where there is not.
 *
 * A town has none, whichever of its quarters the party is in: a city's quarters are numbered on
 * the machinery that numbers a dungeon's floors, and every one but the first used to be fogged.
 */

import { fogApplies } from '../Fog';
import { MapInstance } from '../../../world/types/World';

const map = (locationId: string, level: number): MapInstance => ({
    id: `${locationId}_${level}`,
    locationId,
    name: 'Somewhere',
    level,
    seed: 1,
    rooms: [],
    connections: [],
    entities: []
});

describe('fogApplies', () => {
    it('fogs every floor of a dungeon', () => {
        expect(fogApplies(map('loc_dungeon_3_4', 0), 'dungeon')).toBe(true);
        expect(fogApplies(map('loc_dungeon_3_4', 2), 'dungeon')).toBe(true);
    });

    it('never fogs a city, in any of its quarters', () => {
        expect(fogApplies(map('loc_city_1_2', 0), 'city')).toBe(false);
        expect(fogApplies(map('loc_city_1_2', 1), 'city')).toBe(false);
        expect(fogApplies(map('loc_city_1_2', 5), 'city')).toBe(false);
    });

    it('fogs what lies below a place that is not a city', () => {
        expect(fogApplies(map('loc_starter_town', 0), 'city')).toBe(false);
        expect(fogApplies(map('loc_starter_town', 1), 'city')).toBe(true);
    });
});
