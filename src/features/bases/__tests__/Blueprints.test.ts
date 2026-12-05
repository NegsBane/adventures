/**
 * Ghosts, the build queue, and templates stamped down as ghosts.
 */

import {
    planRefusal, planTile, cancelPlan, moveInQueue, blueprintFrom, blueprintMaterials, stampBlueprint, fromPlanKey
} from '../utils/Blueprints';
import { catchUp, startedBuilds, planKey } from '../utils/CatchUp';
import { createBase } from '../utils/Founding';
import { setTile, layerOf, storedTile, startingLayout } from '../utils/BaseTiles';
import { detectBuildings } from '../utils/Buildings';
import { buildStep } from '../utils/Construction';
import { storeItems } from '../utils/Goods';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (x = 40): Base =>
    createBase({ partyId: 'p', position: { x, y: -12 }, biome: Biome.Forest, worldSeed: 12345, day: 3, bases: [] });

const idOf = (name: string): string => ALL_ITEMS.find(item => item.name === name)!.id;
const built = (cell: string, recipe: string, variant: string, under?: BaseTile['under']): BaseTile =>
    ({ state: 'built', built: cell, recipe, variant, ...(under ? { under } : {}) });
const tileAt = (base: Base, at: Position) => storedTile(layerOf(base, 0)!, at);
const choiceOf = (recipe: string, variant: string) => ({ recipe: tileRecipe(recipe)!, choice: materialChoice(tileRecipe(recipe)!, variant)! });

const builder: Character = { ...makeCharacter({ id: 'ann', name: 'Ann' }), currentHealth: 20, maxHealth: 20 };
const people = new Map([[builder.id, builder]]);
const withBuilder = (base: Base): Base => ({
    ...base,
    stationed: [{ characterId: 'ann', since: base.foundedDay, at: { x: 1, y: 1 }, role: 'builder' } as BaseStation]
});

describe('ghosts', () => {
    it('are planned with no work in them, at the back of the queue, with no materials asked for', () => {
        const base = planTile({ base: founded(), depth: 0, position: { x: 3, y: 3 }, ...choiceOf('road', 'gravel') });
        expect(tileAt(base, { x: 3, y: 3 })).toMatchObject({ state: 'cleared', plan: { recipe: 'road', variant: 'gravel' }, progress: 0 });
        expect(base.queue).toEqual(['0:3,3']);
        expect(fromPlanKey('0:3,3')).toEqual({ depth: 0, position: { x: 3, y: 3 } });
        expect(startedBuilds(base).map(one => one.choice.name)).toEqual(['Gravel road']);
    });

    it('go only where the tile could: cleared, free, off the camp, on its floor, and not over another plan', () => {
        const base = founded();
        const at = (position: Position, recipe: string, variant: string) => planRefusal({ base: planned, depth: 0, position, ...choiceOf(recipe, variant) });
        const planned = planTile({ base, depth: 0, position: { x: 3, y: 3 }, ...choiceOf('road', 'gravel') });
        expect(at({ x: -3, y: 4 }, 'road', 'gravel')).toMatch(/Only cleared ground/);
        expect(at(startingLayout().chest, 'road', 'gravel')).toMatch(/camp stands there/);
        expect(at({ x: 4, y: 4 }, 'wall', 'stone')).toMatch(/has to stand on/);
        expect(at({ x: 3, y: 3 }, 'road', 'dirt')).toMatch(/gravel road is planned there already/);
        expect(at({ x: 4, y: 4 }, 'wall', 'timber')).toBeNull();
    });

    it('are filled by Builders once the store has what they need, and say what they wait for till then', () => {
        const base = withBuilder(planTile({ base: founded(), depth: 0, position: { x: 3, y: 3 }, ...choiceOf('road', 'gravel') }));
        const waiting = catchUp({ base, today: base.foundedDay + 2, people, items: ALL_ITEMS });
        expect(tileAt(waiting.base, { x: 3, y: 3 })?.state).toBe('cleared');
        expect(waiting.base.workNote).toMatch(/waiting for 1 more Stone in the store, for a gravel road/);

        const stocked = storeItems(waiting.base, idOf('Stone'), 1);
        const filled = catchUp({ base: stocked, today: base.foundedDay + 3, people, items: ALL_ITEMS });
        expect(tileAt(filled.base, { x: 3, y: 3 })).toMatchObject({ state: 'built', built: 'gravel' });
        expect(startedBuilds(filled.base)).toEqual([]);
    });

    it('can be worked by the party, and cancelled, work and all', () => {
        const base = planTile({ base: founded(), depth: 0, position: { x: 3, y: 3 }, ...choiceOf('floor', 'dirt') });
        const step = buildStep({ base, depth: 0, position: { x: 3, y: 3 }, ...choiceOf('floor', 'dirt'), members: [builder], items: ALL_ITEMS });
        expect(step.status).toBe('working');
        if (step.status !== 'working') return;
        expect(tileAt(step.base, { x: 3, y: 3 })?.progress).toBeGreaterThan(0);
        const cancelled = cancelPlan(step.base, 0, { x: 3, y: 3 });
        expect(tileAt(cancelled, { x: 3, y: 3 })).toEqual({ state: 'cleared' });
        expect(cancelled.queue).toEqual([]);
    });
});

describe('the build queue', () => {
    it('is the order the Builders work in, and can be changed', () => {
        let base = withBuilder(founded());
        base = planTile({ base, depth: 0, position: { x: 9, y: 9 }, ...choiceOf('floor', 'dirt') });
        base = planTile({ base, depth: 0, position: { x: 2, y: 2 }, ...choiceOf('road', 'dirt') });
        expect(startedBuilds(base).map(one => planKey(one.depth, one.position))).toEqual(['0:9,9', '0:2,2']);

        /* One day of work: enough for the first, not the second. */
        const first = catchUp({ base, today: base.foundedDay + 1, people, items: ALL_ITEMS });
        expect(first.report?.built[0]).toBe('Dirt floor');

        const swapped = moveInQueue(base, '0:2,2', -1);
        expect(startedBuilds(swapped).map(one => planKey(one.depth, one.position))).toEqual(['0:2,2', '0:9,9']);
        expect(catchUp({ base: swapped, today: base.foundedDay + 1, people, items: ALL_ITEMS }).report?.built[0]).toBe('Dirt road');
        expect(moveInQueue(swapped, '0:2,2', -1)).toBe(swapped);
    });
});

describe('templates', () => {
    /* A hut: stone walls on gravel round (3,3), a wooden door south, a crate inside. */
    const hut = (): Base => {
        let base = founded();
        const gravel = { built: 'gravel', recipe: 'road', variant: 'gravel' };
        [{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 2, y: 3 }, { x: 4, y: 3 }, { x: 2, y: 4 }, { x: 4, y: 4 }]
            .forEach(at => { base = setTile(base, 0, at, built('masonry', 'wall', 'stone', gravel)); });
        base = setTile(base, 0, { x: 3, y: 4 }, built('door', 'door', 'wood'));
        return setTile(base, 0, { x: 3, y: 3 }, built('crate', 'stockpile', 'wood'));
    };

    it('are saved from a finished building: every tile in and round it, with the floor under each', () => {
        const base = hut();
        const [building] = detectBuildings(base);
        const blueprint = blueprintFrom({ base, building, name: 'Hut', id: 'bp1' });
        expect(blueprint).toMatchObject({ width: 3, height: 3 });
        expect(blueprint.tiles).toHaveLength(9);
        expect(blueprint.tiles.find(one => one.dx === 0 && one.dy === 0)).toEqual({
            dx: 0, dy: 0, recipe: 'wall', variant: 'stone', under: { recipe: 'road', variant: 'gravel' }
        });
        expect(blueprint.tiles.find(one => one.dx === 1 && one.dy === 1)?.recipe).toBe('stockpile');
        expect(blueprintMaterials(blueprint)).toEqual(expect.arrayContaining([{ item: 'Stone', count: 7 * 5 }, { item: 'Timber', count: 2 + 2 }]));
    });

    it('stamp down at another base as ghosts: the floor first where it is missing, then what stands on it', () => {
        const source = hut();
        const blueprint = blueprintFrom({ base: source, building: detectBuildings(source)[0], name: 'Hut', id: 'bp1' });
        const elsewhere = withBuilder(setTile(founded(60), 0, { x: 11, y: 1 }, built('workbench', 'workbench', 'plain')));
        const stamped = stampBlueprint({ base: elsewhere, depth: 0, origin: { x: 10, y: 3 }, blueprint });
        expect(stamped.placed).toBe(9);
        expect(stamped.skipped).toEqual([]);
        expect(tileAt(stamped.base, { x: 10, y: 3 })?.plan).toEqual({ recipe: 'road', variant: 'gravel', next: { recipe: 'wall', variant: 'stone' } });
        expect(tileAt(stamped.base, { x: 11, y: 5 })?.plan).toEqual({ recipe: 'door', variant: 'wood' });

        /* Stocked and left to the Builders, the hut goes up: gravel, then the walls on it. */
        const stocked = storeItems(storeItems(stamped.base, idOf('Stone'), 35), idOf('Timber'), 4);
        const done = catchUp({ base: stocked, today: elsewhere.foundedDay + 30, people, items: ALL_ITEMS });
        expect(tileAt(done.base, { x: 10, y: 3 })).toMatchObject({ built: 'masonry', under: { built: 'gravel' } });
        expect(detectBuildings(done.base).some(one => one.interior.length === 1)).toBe(true);
        expect(startedBuilds(done.base)).toEqual([]);
    });

    it('leave alone what is already built as they have it, and skip, and say, what cannot go', () => {
        const source = hut();
        const blueprint = blueprintFrom({ base: source, building: detectBuildings(source)[0], name: 'Hut', id: 'bp1' });
        const again = stampBlueprint({ base: source, depth: 0, origin: { x: 2, y: 2 }, blueprint });
        expect(again).toMatchObject({ placed: 0, already: 9, skipped: [] });

        const edge = stampBlueprint({ base: founded(), depth: 0, origin: { x: -1, y: 5 }, blueprint });
        expect(edge.skipped.length).toBeGreaterThan(0);
        expect(edge.skipped[0]).toMatch(/Only cleared ground/);
        expect(edge.placed + edge.skipped.length).toBe(9);
    });

    it('keep what goes on top when the party works the floor under it', () => {
        const base = planTile({
            base: founded(), depth: 0, position: { x: 3, y: 3 }, ...choiceOf('road', 'dirt'), next: { recipe: 'wall', variant: 'timber' }
        });
        let current = base;
        for (;;) {
            const step = buildStep({ base: current, depth: 0, position: { x: 3, y: 3 }, ...choiceOf('road', 'dirt'), members: [builder], items: ALL_ITEMS });
            if (step.status === 'refused') throw new Error(step.reason);
            current = step.base;
            if (step.status === 'built') break;
            expect(tileAt(current, { x: 3, y: 3 })?.plan?.next).toEqual({ recipe: 'wall', variant: 'timber' });
        }
        expect(tileAt(current, { x: 3, y: 3 })).toMatchObject({ built: 'dirt_road', plan: { recipe: 'wall', variant: 'timber' }, progress: 0 });
    });
});
