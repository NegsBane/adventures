/**
 * Underground hazards: where they lie, the hints, what each does when the party clears into it,
 * what keeps each from springing, and that none of them ever traps the party.
 */

import { hazardsIn, HAZARD_TYPES, HazardSite, HazardType } from '../data/Hazards';
import {
    springHazard, settleRefills, hazardAt, hazardHints, routeOpen, hurtBy,
    CAVE_IN_DAMAGE, GAS_DAMAGE, BLAST_DAMAGE, FALL_DAMAGE, FLOOD_DAYS, LAVA_DAYS
} from '../utils/Hazards';
import { createBase } from '../utils/Founding';
import { setTile, layerOf, storedTile, isCleared, layersOf } from '../utils/BaseTiles';
import { clearableAt } from '../utils/Clearing';
import { stairsAt } from '../utils/Layers';
import { tileKind } from '../data/TileKinds';
import { generatedTileAt } from '../data/BaseMap';
import { Base, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';

const founded = (x = 40): Base =>
    createBase({ partyId: 'p', position: { x, y: -12 }, biome: Biome.Mountains, worldSeed: 12345, day: 3, bases: [] });

const built = (cell: string, recipe = cell, variant = 'plain'): BaseTile => ({ state: 'built', built: cell, recipe, variant });
const at = (x: number, y: number): Position => ({ x, y });

/** The first hazard of a kind at a depth, across a few bases and chunks, with the base it is in. */
const findHazard = (type: HazardType, depth: number): { base: Base; site: HazardSite } => {
    for (let x = 40; x < 400; x += 7) {
        const base = founded(x);
        for (let cy = -3; cy <= 3; cy++) {
            for (let cx = -3; cx <= 3; cx++) {
                const site = hazardsIn(base, depth, cx, cy).find(one => one.type === type);
                if (site) return { base, site };
            }
        }
    }
    throw new Error(`no ${type} at depth ${depth}`);
};

/**
 * A layer down to `depth` holding a hazard's site: open ground in a 7×7 square round it, the site
 * itself cleared (as the party's clear leaves it), and a way up at the square's top-left corner.
 */
const dugOut = (type: HazardType, depth: number) => {
    const { base: found, site } = findHazard(type, depth);
    let base: Base = { ...found, layers: [...layersOf(found), ...Array.from({ length: depth }, (_, i) => ({ depth: i + 1, underground: true, chunks: {} }))] };
    for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) base = setTile(base, depth, at(site.at.x + dx, site.at.y + dy), { state: 'cleared' });
    }
    const out = at(site.at.x - 3, site.at.y - 3);
    base = setTile(base, depth, out, { state: 'built', built: 'stairs_up', recipe: 'way_up', variant: 'stairs' });
    const party = [{ id: 'wren', position: at(site.at.x - 1, site.at.y) }, { id: 'far', position: at(site.at.x - 3, site.at.y + 3) }];
    return { base, site, party, out };
};

const refillAt = (base: Base, depth: number, position: Position) => storedTile(layerOf(base, depth)!, position)?.refill;

describe('where hazards lie', () => {
    it('never on the surface; deeper kinds only deeper; rock-bound kinds only in rock', () => {
        const base = founded();
        expect(hazardsIn(base, 0, 1, 1)).toEqual([]);
        const kindsAt = (depth: number) => new Set([-3, -2, -1, 0, 1, 2, 3].flatMap(cy => [-3, -2, -1, 0, 1, 2, 3]
            .flatMap(cx => [40, 47, 54, 61].flatMap(x => hazardsIn(founded(x), depth, cx, cy).map(one => one.type)))));
        const first = kindsAt(1);
        expect(first.has('lava')).toBe(false);
        expect(first.has('unstable')).toBe(false);
        expect(first.has('cave_in')).toBe(true);
        expect(kindsAt(3).has('lava')).toBe(true);
        expect(hazardsIn(base, 2, 1, 1)).toEqual(hazardsIn(founded(), 2, 1, 1));
        const rocky = findHazard('gas', 1);
        expect(['rock', 'crystal']).toContain(generatedTileAt(rocky.base, 1, rocky.site.at).cell);
        expect(Object.values(HAZARD_TYPES).every(one => one.hint.length > 0 && one.prevent.length > 0)).toBe(true);
    });

    it('are hinted while they can be seen, and only until they spring', () => {
        const { base, site } = findHazard('cave_in', 1);
        let opened: Base = { ...base, layers: [...layersOf(base), { depth: 1, underground: true, chunks: {} }] };
        opened = setTile(opened, 1, at(site.at.x - 1, site.at.y), { state: 'cleared' });
        expect(hazardHints(opened, 1).get(`${site.at.x},${site.at.y}`)).toMatch(/Cracks/);
        expect(hazardAt(opened, 1, site.at)?.id).toBe(site.id);
        const sprung: Base = { ...opened, hazards: { [site.id]: 'sprung' } };
        expect(hazardHints(sprung, 1).size).toBe(0);
        expect(hazardAt(sprung, 1, site.at)).toBeNull();
    });
});

describe('when they spring', () => {
    it('a cave-in brings rubble down round it, needing no tool, and hurts those close; a support holds it', () => {
        const { base, site, party } = dugOut('cave_in', 1);
        const result = springHazard({ base, site, party, flame: false, today: 5 });
        expect(result.base.hazards?.[site.id]).toBe('sprung');
        expect(refillAt(result.base, 1, at(site.at.x + 1, site.at.y))?.kind).toBe('cave_rubble');
        expect(refillAt(result.base, 1, party[0].position)).toBeUndefined();
        expect(result.hurt).toEqual([{ id: 'wren', damage: CAVE_IN_DAMAGE }]);
        expect(tileKind('cave_rubble')?.tool).toBeNull();
        expect(isCleared(layerOf(result.base, 1)!, at(site.at.x + 1, site.at.y))).toBe(false);
        /* Rubble next to open ground is cleared like any tile: by hand, with no tool. */
        expect(clearableAt(result.base, 1, at(site.at.x + 2, site.at.y))?.id).toBe('cave_rubble');

        const held = springHazard({ base: setTile(base, 1, at(site.at.x + 2, site.at.y + 2), built('support', 'support', 'timber')), site, party, flame: false, today: 5 });
        expect(held).toMatchObject({ hurt: [], fall: false, entry: expect.stringMatching(/supports hold/) });
        expect(refillAt(held.base, 1, at(site.at.x + 1, site.at.y))).toBeUndefined();
    });

    it('a flood fills open ground, drains in a few days, and a pump takes it; walls keep it back', () => {
        const { base, site, party } = dugOut('flood', 1);
        const walled = [-3, -2, -1, 0, 1, 2, 3].reduce((acc, dy) => setTile(acc, 1, at(site.at.x + 2, site.at.y + dy), built('masonry', 'wall', 'stone')), base);
        const result = springHazard({ base: walled, site, party, flame: false, today: 5 });
        expect(refillAt(result.base, 1, at(site.at.x + 1, site.at.y))).toEqual({ kind: 'floodwater', until: 5 + FLOOD_DAYS });
        expect(refillAt(result.base, 1, at(site.at.x + 3, site.at.y))).toBeUndefined();
        expect(settleRefills(result.base, 5 + FLOOD_DAYS - 1).changed).toBe(0);
        const drained = settleRefills(result.base, 5 + FLOOD_DAYS);
        expect(drained.changed).toBeGreaterThan(0);
        expect(isCleared(layerOf(drained.base, 1)!, at(site.at.x + 1, site.at.y))).toBe(true);

        const pumped = springHazard({ base: setTile(base, 1, at(site.at.x + 3, site.at.y), built('pump')), site, party, flame: false, today: 5 });
        expect(pumped.entry).toMatch(/down the drains/);
    });

    it('a gas pocket chokes those close, blows with a flame near, and a ventilation shaft lets it out', () => {
        const { base, site, party } = dugOut('gas', 1);
        expect(springHazard({ base, site, party, flame: false, today: 5 }).hurt).toEqual([{ id: 'wren', damage: GAS_DAMAGE }]);
        const blown = springHazard({ base, site, party, flame: true, today: 5 });
        expect(blown.hurt).toEqual([{ id: 'wren', damage: BLAST_DAMAGE }, { id: 'far', damage: BLAST_DAMAGE }]);
        expect(springHazard({ base: setTile(base, 1, at(site.at.x + 2, site.at.y), built('wall_torch')), site, party, flame: false, today: 5 }).entry).toMatch(/blows/);
        expect(springHazard({ base: setTile(base, 1, at(site.at.x + 2, site.at.y), built('vent_shaft')), site, party, flame: true, today: 5 }))
            .toMatchObject({ hurt: [], entry: expect.stringMatching(/ventilation shaft/) });
    });

    it('lava wells up, burns those beside it, cools to rock needing no tool; water cools it at once', () => {
        const { base, site, party } = dugOut('lava', 3);
        const result = springHazard({ base, site, party, flame: false, today: 5 });
        expect(refillAt(result.base, 3, site.at)).toEqual({ kind: 'lava_flow', until: 5 + LAVA_DAYS, then: 'cooled_lava' });
        expect(result.hurt.map(one => one.id)).toContain('wren');
        const cooled = settleRefills(result.base, 5 + LAVA_DAYS).base;
        expect(refillAt(cooled, 3, site.at)).toEqual({ kind: 'cooled_lava' });
        expect(tileKind('cooled_lava')?.tool).toBeNull();
        const quenched = springHazard({ base: setTile(base, 3, at(site.at.x + 2, site.at.y + 2), built('drain')), site, party, flame: false, today: 5 });
        expect(refillAt(quenched.base, 3, site.at)).toEqual({ kind: 'cooled_lava' });
        expect(quenched.hurt).toEqual([]);
    });

    it('an unstable floor drops the party to the layer below, beside a rope back up; a support holds it', () => {
        const { base, site, party } = dugOut('unstable', 2);
        const result = springHazard({ base, site, party, flame: false, today: 5 });
        expect(result.fall).toBe(true);
        expect(result.hurt).toEqual(party.map(one => ({ id: one.id, damage: FALL_DAMAGE })));
        expect(stairsAt(result.base, 2, site.at)).toEqual({ goes: 'down', to: 3 });
        expect(stairsAt(result.base, 3, site.at)).toEqual({ goes: 'up', to: 2 });
        expect(springHazard({ base: setTile(base, 2, at(site.at.x + 1, site.at.y + 1), built('support', 'support', 'stone')), site, party, flame: false, today: 5 }).fall).toBe(false);
    });
});

describe('never a trap', () => {
    it('leaves the party a way out: no tile is filled that would cut it off', () => {
        /* A corridor from the way up east to the party, the cave-in's rock just past the party. */
        const { base: found, site } = findHazard('cave_in', 1);
        let base: Base = { ...found, layers: [...layersOf(found), { depth: 1, underground: true, chunks: {} }] };
        for (let dx = -5; dx <= 0; dx++) base = setTile(base, 1, at(site.at.x + dx, site.at.y), { state: 'cleared' });
        const out = at(site.at.x - 5, site.at.y);
        base = setTile(base, 1, out, { state: 'built', built: 'stairs_up', recipe: 'way_up', variant: 'stairs' });
        const party = [{ id: 'wren', position: at(site.at.x - 1, site.at.y) }];
        const result = springHazard({ base, site, party, flame: false, today: 5 });
        expect(refillAt(result.base, 1, at(site.at.x - 2, site.at.y))).toBeUndefined();
        expect(refillAt(result.base, 1, at(site.at.x - 3, site.at.y))).toBeUndefined();
        expect(routeOpen(result.base, 1, party.map(one => one.position), new Set())).toBe(true);
        expect(refillAt(result.base, 1, site.at)?.kind).toBe('cave_rubble');
    });

    it('never takes anybody below 1 health', () => {
        expect(hurtBy(10, 4)).toBe(6);
        expect(hurtBy(3, 6)).toBe(1);
        expect(hurtBy(1, 6)).toBe(1);
    });
});
