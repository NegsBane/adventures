/**
 * Whether a place lies under the sky or under the ground, asked of what it is.
 *
 * It used to be "anything but a city is dark", so the square where a run begins was a cave: searching
 * it in full sun was "in the dark".
 */

import { MapInstance } from '../../../world/types/World';
import { isDark, isUnderground, keepsHours } from '../Light';
import { fogApplies } from '../Fog';

const map = (locationId: string, level = 0, more: Partial<MapInstance> = {}): MapInstance =>
    ({ id: 'm', locationId, name: '', level, seed: 1, rooms: [], connections: [], entities: [], ...more });

const SKY: Array<[string, number]> = [
    ['loc_starter_town', 0], ['loc_city_0_0', 0], ['loc_city_-3_2', 4], ['wilderness', 0], ['camp', 0], ['loc_village_1_1', 0]
];
const GROUND: Array<[string, number]> = [
    ['loc_starter_town', 1], ['loc_dungeon_1_1', 0], ['loc_dungeon_1_1', 3], ['loc_poi_calling_house', 0], ['gaol', 0], ['loc_village_1_1', 1]
];

it('knows every place under the sky, and every place under the ground', () => {
    SKY.forEach(([id, level]) => expect([id, level, isUnderground(map(id, level))]).toEqual([id, level, false]));
    GROUND.forEach(([id, level]) => expect([id, level, isUnderground(map(id, level))]).toEqual([id, level, true]));
});

it('believes a map that says it for itself', () => {
    expect(isUnderground(map('base_1', 1, { underground: true }))).toBe(true);
    expect(isUnderground(map('base_1', 0, { underground: false }))).toBe(false);
});

it('is not dark by day in the square, and is in the cellar under it', () => {
    expect(isDark(map('loc_starter_town'), [], { x: 1, y: 1 })).toBe(false);
    expect(isDark(map('loc_starter_town', 1), [], { x: 1, y: 1 })).toBe(true);
    expect(fogApplies(map('loc_starter_town'))).toBe(false);
    expect(fogApplies(map('loc_starter_town', 1))).toBe(true);
});

it('lets night fall where the party stays, and not where it only passes', () => {
    expect([map('loc_city_0_0'), map('loc_starter_town'), map('b', 0, { underground: false })].map(keepsHours)).toEqual([true, true, true]);
    expect([map('camp'), map('wilderness'), map('gaol'), map('loc_dungeon_0_0')].map(keepsHours)).toEqual([false, false, false, false]);
});
