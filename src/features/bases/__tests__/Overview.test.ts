/**
 * The base screens' pure parts: a many-roomed map stitched into one sheet for the minimap, the
 * base map's landmarks, and the overview's alerts, storage, totals and directions.
 */

import { stitchRooms } from '../../game-map/utils/LocalMap';
import { baseAlerts, alertScore, storageByCategory, combinedStorage, everyoneStationed, directionTo } from '../utils/Overview';
import { baseLandmarks } from '../utils/BaseLandmarks';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { planTile } from '../utils/Blueprints';
import { openLayerBelow } from '../utils/Layers';
import { storeItems, storeLoads } from '../utils/Goods';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { MapInstance } from '../../world/types/World';
import { RoomCell } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (x = 40, name?: string): Base => {
    const base = createBase({ partyId: 'p', position: { x, y: -12 }, biome: Biome.Hills, worldSeed: 12345, day: 3, bases: [] });
    return name ? { ...base, name } : base;
};
const idOf = (name: string) => ALL_ITEMS.find(item => item.name === name)!.id;
const built = (cell: string, recipe = cell, variant = 'plain'): BaseTile => ({ state: 'built', built: cell, recipe, variant });
const person = (id: string, health = 20): Character => ({ ...makeCharacter({ id, name: id[0].toUpperCase() + id.slice(1) }), currentHealth: health, maxHealth: 20 });
const staffed = (base: Base, ...stations: Array<[string, string | null]>): Base => ({
    ...base,
    stationed: stations.map(([characterId, role]): BaseStation => ({ characterId, since: 3, at: { x: 2, y: 2 }, role }))
});

describe('the minimap of a many-roomed map', () => {
    const grid = (fill: RoomCell['type']): RoomCell[][] => Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => ({ type: fill, walkable: true })));
    const templates = new Map([['a', { cells: grid('grass') }], ['b', { cells: grid('silt') }]]);
    const instance = {
        rooms: [
            { instanceId: 'a', roomTemplateId: 'a', origin: { x: 0, y: 0 } },
            { instanceId: 'b', roomTemplateId: 'b', origin: { x: 16, y: -16 } }
        ]
    } as unknown as MapInstance;

    it('is every room on one sheet, from the corner of them all, with void between', () => {
        const sheet = stitchRooms(instance, templates);
        expect(sheet.origin).toEqual({ x: 0, y: -16 });
        expect(sheet.cells).toHaveLength(32);
        expect(sheet.cells[0]).toHaveLength(32);
        expect(sheet.cells[0][0].type).toBe('void');
        expect(sheet.cells[16][0].type).toBe('grass');
        expect(sheet.cells[0][16].type).toBe('silt');
    });

    it('is cut to a window round the party when asked, kept inside the map', () => {
        const near = stitchRooms(instance, templates, { around: { x: 20, y: -10 }, width: 10, height: 8 });
        expect(near.cells).toHaveLength(8);
        expect(near.cells[0]).toHaveLength(10);
        expect(near.origin).toEqual({ x: 15, y: -14 });
        const corner = stitchRooms(instance, templates, { around: { x: 0, y: 15 }, width: 10, height: 8 });
        expect(corner.origin).toEqual({ x: 0, y: 8 });
    });
});

describe('the base map\'s landmarks', () => {
    it('list who and what is where on a layer, in groups', () => {
        let base = staffed(founded(), ['ann', 'builder']);
        base = setTile(base, 0, { x: 3, y: 3 }, built('quarry', 'quarry', 'stone'));
        base = setTile(base, 0, { x: 5, y: 3 }, built('workbench', 'workbench', 'plain'));
        base = planTile({ base, depth: 0, position: { x: 7, y: 3 }, recipe: tileRecipe('road')!, choice: materialChoice(tileRecipe('road')!, 'dirt')! });
        base = openLayerBelow(setTile(base, 0, { x: 9, y: 9 }, built('stairs_down', 'stairway', 'stone')), 0, { x: 9, y: 9 }, 'stairs');
        const groups = baseLandmarks(base, 0, new Map([['ann', person('ann')]]));
        const names = Object.fromEntries(groups.map(one => [one.group, one.items.map(item => item.name)]));
        expect(names['Stationed here']).toEqual(['Ann']);
        expect(names.Production).toEqual(['Quarry']);
        expect(names['Crafting stations']).toEqual(['Workbench']);
        expect(names['Ways between layers']).toEqual(['Down to the first layer down']);
        expect(names.Planned).toEqual(['Dirt road']);
        expect(baseLandmarks(base, 1, new Map()).find(one => one.group === 'Ways between layers')?.items[0].name).toBe('Up to the surface');
    });
});

describe('the overview', () => {
    it('says what a base needs looked at, the most pressing first', () => {
        let base = staffed(founded(), ['ann', null], ['bo', 'quartermaster'], ['cy', 'builder']);
        base = { ...base, workNote: 'The builders are waiting for 4 more Stone in the store, for a stone wall.' };
        const people = new Map([['ann', person('ann')], ['bo', person('bo')], ['cy', person('cy', 0)]]);
        const alerts = baseAlerts(base, people, ALL_ITEMS);
        expect(alerts[0]).toEqual({ weight: 3, text: 'Cy is down.' });
        expect(alerts.map(one => one.text)).toEqual(expect.arrayContaining([
            'Ann has no role.',
            expect.stringMatching(/^Bo has no room to work/),
            expect.stringMatching(/^Builders: The builders are waiting/)
        ]));
        expect(alertScore(alerts)).toBeGreaterThan(alertScore(baseAlerts(founded(), new Map(), ALL_ITEMS)));
        expect(baseAlerts(founded(), new Map(), ALL_ITEMS)).toEqual([]);
    });

    it('drops a production note the base has outgrown since the last catch-up', () => {
        /* Found in play: a miner set from afar, and the quarry still said nobody worked it. */
        let base = setTile(founded(), 0, { x: 3, y: 3 }, built('quarry', 'quarry', 'stone'));
        const key = '0:3,3';
        base ={ ...base, production: { [key]: { note: 'Nobody works it, so it makes nothing.' } } };
        const quarryAlert = (one: Base, people: Map<string, Character>) =>
            baseAlerts(one, people, ALL_ITEMS).find(alert => alert.text.startsWith('Quarry'));
        expect(quarryAlert(base, new Map())?.text).toBe('Quarry: Nobody works it, so it makes nothing.');
        const mined = staffed(base, ['ann', 'miner']);
        expect(quarryAlert(mined, new Map([['ann', person('ann')]]))).toBeUndefined();
        const waiting = { ...mined, production: { [key]: { note: 'Waiting for Coal in the store.' } } };
        expect(quarryAlert(waiting, new Map([['ann', person('ann')]]))?.text).toBe('Quarry: Waiting for Coal in the store.');
    });

    it('lists what a base holds by category, and adds up every base\'s', () => {
        const one = storeLoads(storeItems(storeItems(founded(40, 'Alpha'), idOf('Stone'), 5), idOf('Timber'), 2), 'peat', 1);
        const two = storeItems(founded(60, 'Beta'), idOf('Stone'), 3);
        const held = storageByCategory(one, ALL_ITEMS);
        expect(held.categories.find(group => group.category === 'Materials')?.goods).toEqual([{ name: 'Stone', count: 5 }, { name: 'Timber', count: 2 }]);
        expect(held.loads).toEqual([{ tag: 'peat', count: 1 }]);
        const totals = combinedStorage([one, two], ALL_ITEMS);
        expect(totals.goods.find(good => good.name === 'Stone')).toEqual({ name: 'Stone', count: 8, where: 2 });
        expect(totals.loads).toEqual([{ tag: 'peat', count: 1 }]);
    });

    it('lists everybody stationed, and where', () => {
        const alpha = staffed(founded(40, 'Alpha'), ['ann', 'builder']);
        const beta = staffed(founded(60, 'Beta'), ['bo', null]);
        const list = everyoneStationed([beta, alpha], new Map([['ann', person('ann')], ['bo', person('bo')]]));
        expect(list.map(one => [one.who.name, one.base.name, one.role])).toEqual([['Ann', 'Alpha', 'builder'], ['Bo', 'Beta', null]]);
    });

    it('says where a base lies from the party', () => {
        expect(directionTo({ x: 0, y: 0 }, { x: 0, y: 0 })).toBe('here');
        expect(directionTo({ x: 0, y: 0 }, { x: -12, y: -11 })).toBe('12 tiles north-west');
        expect(directionTo({ x: 0, y: 0 }, { x: 5, y: 1 })).toBe('5 tiles east');
        expect(directionTo({ x: 0, y: 0 }, { x: 0, y: 1 })).toBe('1 tile south');
    });
});
