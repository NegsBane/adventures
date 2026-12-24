/**
 * Ports and shipping: where a base may build a port, the dock and the pier, shipping routes and
 * the boats given to them, water the whole way, voyages by length and pace, the hold, and
 * always unloading.
 */

import {
    portSite, isPort, waterway, voyageDays, shippingRefusal, runShipping, shipLoad, boatOf, SAILING_DAY
} from '../utils/Shipping';
import { assignRefusal, assignVehicle } from '../utils/Vehicles';
import { addRoute, runCouriers } from '../utils/Couriers';
import { catchUp, reportLines } from '../utils/CatchUp';
import { buildRefusal } from '../utils/Construction';
import { goodsOf, storeItems } from '../utils/Goods';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { OVERLAND_TILE_SIZE } from '../utils/Overland';
import { generatedTileAt } from '../data/BaseMap';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { createChunkManager } from '../../world/utils/ChunkManager';
import { conveyanceById } from '../../party/types/Conveyance';
import { Position } from '../../room-editor/types/Room';
import { Item } from '../../items/types/Item';

const SEED = 20260930;
const manager = createChunkManager(SEED);
const foundAt = (id: string, name: string, position: Position): Base =>
    ({ ...createBase({ partyId: 'p', position, biome: manager.biomeAt(position), worldSeed: SEED, day: 3, bases: [] }), id, name });
const built = (recipe: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    return { state: 'built', built: def.materials[0].cell, recipe, variant: def.materials[0].id };
};
const ITEMS = [{ id: 'ore', name: 'Ore', weight: 5 }, { id: 'salt', name: 'Salt', weight: 1 }] as unknown as Item[];
const docked = (base: Base) => setTile(setTile(base, 0, { x: 3, y: 3 }, built('dock')), 0, { x: 5, y: 3 }, built('dock'));

/* Land tiles touching the sea, near the start: two of them on the same water, some way apart. */
const coastal: Position[] = [];
for (let y = -60; y <= 60 && coastal.length < 400; y += 2) {
    for (let x = -60; x <= 60; x += 2) {
        const at = { x, y };
        if (!manager.isPassable(at) || manager.locationAt(at)) continue;
        if ([-1, 0, 1].some(dy => [-1, 0, 1].some(dx => manager.biomeAt({ x: x + dx, y: y + dy }) === Biome.Ocean))) coastal.push(at);
    }
}
const home = foundAt('a', 'Alpha', coastal[0]);
const far = coastal.slice(1).map(at => foundAt('b', 'Beta', at))
    .find(one => Math.max(Math.abs(one.position.x - home.position.x), Math.abs(one.position.y - home.position.y)) >= 10 && waterway(home, one) !== null)!;
/* Inland: no coast, river or sea round it. */
const inlandAt = (() => {
    for (let y = -60; y <= 60; y += 3) for (let x = -60; x <= 60; x += 3) {
        const at = { x, y };
        if (!manager.isPassable(at) || manager.locationAt(at)) continue;
        if ([-2, -1, 0, 1, 2].every(dy => [-2, -1, 0, 1, 2].every(dx => {
            const near = manager.tileAt({ x: x + dx, y: y + dy });
            return near.biome !== Biome.Ocean && near.biome !== Biome.Coast && !near.river;
        }))) return at;
    }
    throw new Error('no inland tile');
})();
const inland = foundAt('c', 'Gamma', inlandAt);

/** Alpha and Beta with docks, salt at Alpha, a shipping route to Beta, and a coastal cog on it. */
const shipping = (stock = 1000, keep = 0, boat: string | null = 'coastal_cog') => {
    let from = addRoute(storeItems(docked(home), 'salt', stock), { toBaseId: 'b', goods: [{ itemId: 'salt', keep }], by: 'ship' }, 'r1');
    if (boat) from = assignVehicle(from, boat, 'shipping', 3, 'r1');
    return { from, to: docked(far) };
};

describe('Ports', () => {
    it('are for a base on the coast or by a river, and a dock or a pier is one', () => {
        expect(portSite(home)).toBe(true);
        expect(portSite(inland)).toBe(false);
        expect(isPort(home)).toBe(false);
        expect(isPort(docked(home))).toBe(true);
        expect(isPort(setTile(home, 0, { x: 3, y: 3 }, built('pier')))).toBe(true);
    });

    it('take a dock only where there is a coast or a river, and a pier only out over the sea', () => {
        const dock = tileRecipe('dock')!;
        expect(buildRefusal({ base: inland, depth: 0, position: { x: 2, y: 2 }, recipe: dock, choice: materialChoice(dock, 'wood')! }))
            .toMatch(/goes beside open water|wants a coast or a river/);
        const pier = tileRecipe('pier')!;
        const choice = materialChoice(pier, 'wood')!;
        expect(buildRefusal({ base: home, depth: 0, position: { x: 2, y: 2 }, recipe: pier, choice })).toContain("the sea's open water");
        /* Out on the open water of the sea tile next door. */
        const sea = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: dx * OVERLAND_TILE_SIZE, y: dy * OVERLAND_TILE_SIZE }))
            .find(at => generatedTileAt(home, 0, at).kind === 'open_water');
        expect(sea).toBeDefined();
        expect(buildRefusal({ base: home, depth: 0, position: sea!, recipe: pier, choice })).toBeNull();
    });
});

describe('Shipping routes', () => {
    it('want water the whole way, and take its length × the boat’s pace ÷ 8 in days each way', () => {
        const length = waterway(home, far)!;
        expect(length).toBeGreaterThan(0);
        expect(waterway(home, inland)).toBeNull();
        const cog = conveyanceById('coastal_cog')!;
        expect(voyageDays(length, cog)).toBe(Math.max(1, Math.ceil((length * cog.pace) / SAILING_DAY)));
        expect(voyageDays(1, cog)).toBe(1);
        expect(voyageDays(80, conveyanceById('fishing_boat')!)).toBe(10);
    });

    it('wait, and say why: no port at either end, no boat, no water', () => {
        const { from, to } = shipping();
        const route = from.routes![0];
        expect(shippingRefusal(from, route, [from, to])).toBeNull();
        expect(shippingRefusal(home, route, [home, to])).toContain('Alpha has no dock or pier');
        expect(shippingRefusal(from, route, [from, far])).toContain('Beta has no dock or pier');
        const unboated = shipping(1000, 0, null).from;
        expect(shippingRefusal(unboated, unboated.routes![0], [unboated, to])).toBe('No boat is given to the route.');
        const dry = { ...docked(inland), id: 'b', name: 'Beta' };
        expect(shippingRefusal(from, route, [from, dry])).toContain('No water runs the whole way from Alpha to Beta');
    });

    it('sail there and back, carrying what the hold takes, keeping what the route keeps, and always unloading', () => {
        const { from, to } = shipping(1000, 0);
        const cog = boatOf(from, from.routes![0])!;
        const roundTrip = 2 * voyageDays(waterway(from, to)!, cog);
        const run = runShipping({ base: from, bases: [from, to], from: 3, to: 3 + roundTrip, items: ITEMS });
        expect(run.voyages).toBe(1);
        expect(run.deliveries.get('b')).toEqual({ salt: shipLoad(cog) });
        expect(goodsOf(run.base).items.salt).toBe(1000 - shipLoad(cog));
        expect(run.base.routes![0].lastTrip?.carried).toEqual({ salt: shipLoad(cog) });
        /* Half a voyage waits for next time. */
        const half = runShipping({ base: from, bases: [from, to], from: 3, to: 3 + roundTrip + Math.floor(roundTrip / 2), items: ITEMS });
        expect(half.base.routes![0].voyageDays).toBe(Math.floor(roundTrip / 2));
        /* Keeping at least so many. */
        const kept = shipping(30, 20);
        const little = runShipping({ base: kept.from, bases: [kept.from, kept.to], from: 3, to: 3 + roundTrip * 3, items: ITEMS });
        expect(little.deliveries.get('b')).toEqual({ salt: 10 });
        expect(goodsOf(little.base).items.salt).toBe(20);
    });

    it('are the ships’: the Couriers leave them alone, and the catch-up says what was shipped', () => {
        const { from, to } = shipping(100, 0);
        const couriered = runCouriers({ base: from, bases: [from, to], from: 3, to: 40, people: new Map(), items: ITEMS });
        expect(couriered.deliveries.size).toBe(0);
        expect(couriered.base.routes![0]).toEqual(from.routes![0]);
        const caught = catchUp({ base: { ...from, workedDay: 3 }, today: 40, people: new Map(), items: ITEMS, bases: [from, to], encountersOff: true });
        expect(caught.report?.shipped?.get('b')).toEqual({ salt: 100 });
        expect(reportLines(caught.base, caught.report!, ITEMS, [from, to]).join(' ')).toContain('Ships from Alpha carry 100 × Salt to Beta');
    });

    it('take a boat given at the base, kept at a dock, one to a route, and nothing else sails', () => {
        const { from } = shipping(100, 0, null);
        const ask = (over: Partial<Parameters<typeof assignRefusal>[0]>) =>
            assignRefusal({ base: from, owned: ['coastal_cog', 'fishing_boat', 'riding_horse'], conveyanceId: 'coastal_cog', task: 'shipping', here: true, routeId: 'r1', ...over });
        expect(ask({})).toBeNull();
        expect(ask({ task: 'couriers' })).toBe('A boat works a shipping route.');
        expect(ask({ conveyanceId: 'riding_horse' })).toContain('cannot sail');
        expect(ask({ routeId: 'nowhere' })).toBe('There is no such shipping route.');
        expect(ask({ base: { ...from, layers: home.layers } })).toContain('dock');
        const sailing = assignVehicle(from, 'coastal_cog', 'shipping', 3, 'r1');
        expect(boatOf(sailing, sailing.routes![0])?.id).toBe('coastal_cog');
        expect(assignRefusal({ base: sailing, owned: ['fishing_boat'], conveyanceId: 'fishing_boat', task: 'shipping', here: true, routeId: 'r1' }))
            .toBe('A boat already sails that route.');
    });
});
