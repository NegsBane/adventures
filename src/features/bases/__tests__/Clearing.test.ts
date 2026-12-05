/**
 * Clearing a base's ground: what can be cleared, the work, the roll and what it gives.
 *
 * The rules are pure (`bases/utils/Clearing.ts`), so each is played through here on a base and
 * a party made in the test. The one-click job that works a tile to the end is played through
 * the real game in `test/playtest/BaseFounding.test.tsx`.
 */

import {
    clearableAt, clearStep, clearingRoute, workPerAction, bestClearer, YIELD_SHARES, SKILL_LEVELS_PER_WORK, asNodeKind, CLEAR_PRACTICE
} from '../utils/Clearing';
import { TILE_KINDS, tileKind, DEN_CHANCE, SURFACE_TABLES } from '../data/TileKinds';
import { generatedTileAt, seenTiles } from '../data/BaseMap';
import { createBase } from '../utils/Founding';
import { layerOf, setTile, storedTile, isCleared } from '../utils/BaseTiles';
import { WORK, WORK_PER_ACTION } from '../utils/Work';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { ALL_ITEMS } from '../../items/data';
import { SKILLS } from '../../character-builder/types/Skills';
import { NODE_KINDS } from '../../gathering/data/Nodes';
import { gatheringToolBonus } from '../../items/utils/GatheringTools';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (biome = Biome.Forest): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 3, bases: [] });

/** A tile just east of the cleared start, orthogonally next to it, and what it is. */
const EAST: Position = { x: 16, y: 5 };

/** Work a tile until it is cleared or something stops it, and say what came of the last step. */
const workOut = (base: Base, position: Position, roll: () => number, members = [makeCharacter({ name: 'Wren' })]) => {
    let current = base;
    let steps = 0;
    for (;;) {
        const step = clearStep({ base: current, depth: 0, position, members, items: ALL_ITEMS, roll });
        steps++;
        if (step.status !== 'working') return { step, steps };
        current = step.base;
    }
};

afterEach(() => jest.restoreAllMocks());

describe('the tile definitions', () => {
    it('gives every kind a skill, a tool and tier, work, a difficulty, yields and a den chance', () => {
        TILE_KINDS.forEach(kind => {
            expect(SKILLS[kind.skill]).toBeDefined();
            expect(kind.tool === null ? kind.tier === 0 : kind.tier >= 1).toBe(true);
            expect(WORK[kind.work]).toBeGreaterThan(0);
            /* Open ground is cleared in a moment; everything else takes some doing. */
            expect(kind.difficulty).toBeGreaterThanOrEqual(kind.open ? 3 : 7);
            expect(kind.yields.length).toBeGreaterThan(0);
            expect(DEN_CHANCE[kind.den]).toBeDefined();
        });
    });

    it('yields only things the catalogue has, by exact name', () => {
        const missing = TILE_KINDS.flatMap(kind => kind.yields.map(one => one.item))
            .filter(name => !ALL_ITEMS.some(item => item.name === name));
        expect(missing).toEqual([]);
    });

    it('has the plan\'s example tiles as the plan gives them', () => {
        const row = (id: string) => {
            const kind = tileKind(id)!;
            return [kind.tool, kind.tier, kind.work, kind.yields.map(one => one.item).sort(), kind.den];
        };
        expect(row('brush')).toEqual([null, 0, 'short', ['Timber', 'Wild Greens'], 'low']);
        expect(row('tree')).toEqual(['axe', 1, 'medium', ['Feathers', 'Mushrooms', 'Timber'], 'low']);
        expect(row('ancient_tree')).toEqual(['axe', 3, 'long', ['Healing Moss', 'Timber'], 'medium']);
        expect(row('boulder')).toEqual(['pickaxe', 1, 'medium', ['Stone'], 'low']);
        expect(row('ore_vein')).toEqual(['pickaxe', 2, 'long', ['Coal', 'Copper Ore', 'Iron Ore', 'Stone'], 'medium']);
        expect(row('bog')).toEqual(['shovel', 1, 'medium', ['Clay', 'Tar'], 'medium']);
        expect(row('cave_wall')).toEqual(['pickaxe', 1, 'medium', ['Copper Ore', 'Iron Ore', 'Stone'], 'medium']);
        expect(row('ruins')).toEqual(['crowbar', 1, 'long', ['Nails / Rivets', 'Stone'], 'high']);
    });

    it('clears trees and brush by Woodcutting, rock, ore, clay and bog by Mining, wild plants and ruins by Gathering', () => {
        ['brush', 'tree', 'pine', 'ancient_tree'].forEach(id => expect(tileKind(id)?.skill).toBe('woodcutting'));
        ['boulder', 'ore_vein', 'clay_bank', 'bog', 'cave_wall'].forEach(id => expect(tileKind(id)?.skill).toBe('mining'));
        ['tall_grass', 'reeds', 'ruins'].forEach(id => expect(tileKind(id)?.skill).toBe('gathering'));
    });

    it('gives every biome a tile that needs no tool, so a party with none has a way in', () => {
        Object.values(Biome).filter(biome => biome !== Biome.Ocean).forEach(biome => {
            expect(SURFACE_TABLES[biome].some(([id]) => tileKind(id)?.tool === null)).toBe(true);
        });
    });
});

describe('the Woodcutting skill', () => {
    it('is a skill, used untrained, and fells the overland\'s Timber Stand', () => {
        expect(SKILLS.woodcutting).toMatchObject({ name: 'Woodcutting', untrained: true });
        expect(NODE_KINDS.find(kind => kind.id === 'timber_stand')?.skill).toBe('woodcutting');
    });

    it('is helped by a hatchet, as felling a Timber Stand was', () => {
        const hatchet = ALL_ITEMS.find(item => item.name === 'Hatchet');
        expect(gatheringToolBonus(hatchet, 'woodcutting')).toBeGreaterThan(0);
    });
});

describe('what can be cleared', () => {
    const base = founded();

    it('is uncleared ground in view, orthogonally next to cleared ground', () => {
        expect(clearableAt(base, 0, EAST)).toEqual(tileKind(generatedTileAt(base, 0, EAST).kind));
        expect(clearableAt(base, 0, { x: 5, y: -1 })).not.toBeNull();
    });

    it('is never a tile only diagonally next to cleared ground', () => {
        expect(clearableAt(base, 0, { x: 16, y: 16 })).toBeNull();
        expect(clearableAt(base, 0, { x: -1, y: -1 })).toBeNull();
    });

    it('is never hidden ground, or ground already cleared', () => {
        expect(clearableAt(base, 0, { x: 17, y: 5 })).toBeNull();
        expect(clearableAt(base, 0, { x: 4, y: 4 })).toBeNull();
        expect(clearableAt(base, 3, EAST)).toBeNull();
    });

    it('works out Hidden and Uncleared from what is cleared, and stores only what is cleared', () => {
        const cleared = setTile(base, 0, EAST, { state: 'cleared' });
        expect(clearableAt(cleared, 0, { x: 17, y: 5 })).not.toBeNull();
        expect(Object.values(layerOf(cleared, 0)!.chunks).flatMap(chunk => Object.values(chunk.tiles ?? {})))
            .toEqual([{ state: 'cleared' }]);
    });
});

describe('working a tile', () => {
    const base = founded();
    const kind = clearableAt(base, 0, EAST)!;

    it('puts one work an action into it for an untrained hand, and keeps the progress on the tile', () => {
        const wren = makeCharacter({ name: 'Wren' });
        expect(workPerAction(wren, kind)).toBe(WORK_PER_ACTION);
        const step = clearStep({ base, depth: 0, position: EAST, members: [wren], items: ALL_ITEMS });
        expect(step.status).toBe('working');
        if (step.status !== 'working') return;
        expect(step.progress).toBe(1);
        expect(step.needed).toBe(WORK[kind.work]);
        expect(storedTile(layerOf(step.base, 0)!, EAST)).toEqual({ progress: 1 });
        expect(isCleared(layerOf(step.base, 0)!, EAST)).toBe(false);
    });

    it('goes faster for somebody good at the tile\'s skill', () => {
        const skilled = makeCharacter({ name: 'Ash' });
        skilled.skills = { ...skilled.skills, [kind.skill]: { level: SKILL_LEVELS_PER_WORK, bonus: 0, experience: 0 } };
        expect(workPerAction(skilled, kind)).toBe(WORK_PER_ACTION + 1);
        expect(workOut(base, EAST, () => 0.99, [skilled]).steps).toBeLessThan(workOut(base, EAST, () => 0.99).steps);
    });

    it('is done by whoever has the best chance at it', () => {
        const weak = makeCharacter({ id: 'weak', name: 'Weak', attributes: { strength: 0, intuition: 0 } });
        const strong = makeCharacter({ id: 'strong', name: 'Strong', attributes: { strength: 18, intuition: 18 } });
        expect(bestClearer([weak, strong], kind, ALL_ITEMS)?.id).toBe('strong');
    });

    it('takes the tile\'s work in actions, and picks up where it was left', () => {
        const half = Math.floor(WORK[kind.work] / 2);
        let current = base;
        for (let i = 0; i < half; i++) {
            const step = clearStep({ base: current, depth: 0, position: EAST, members: [makeCharacter()], items: ALL_ITEMS });
            if (step.status === 'working') current = step.base;
        }
        expect(storedTile(layerOf(current, 0)!, EAST)?.progress).toBe(half);
        expect(workOut(current, EAST, () => 0.99).steps).toBe(WORK[kind.work] - half);
    });
});

describe('when a clear finishes', () => {
    const base = founded();
    const kind = clearableAt(base, 0, EAST)!;

    it('gives the tile\'s yield on a success, extra on a roll well clear, and clears the tile', () => {
        const { step } = workOut(base, EAST, () => 0.99, [makeCharacter({ attributes: { strength: 18, intuition: 18 } })]);
        expect(step.status).toBe('cleared');
        if (step.status !== 'cleared') return;
        expect(step.succeeded).toBe(true);
        expect(step.found.reduce((sum, one) => sum + one.quantity, 0)).toBe(YIELD_SHARES.wellClear);
        step.found.forEach(one => expect(kind.yields.map(y => y.item)).toContain(one.item.name));
        expect(isCleared(layerOf(step.base, 0)!, EAST)).toBe(true);
        expect(step.worker.inventory.items.reduce((sum, one) => sum + one.quantity, 0)).toBe(YIELD_SHARES.wellClear);
    });

    it('gives a plain success its yield', () => {
        /* Brush is easy: an ordinary hand passes on the lowest roll, but not by much. */
        const { step } = workOut(base, EAST, () => 0, [makeCharacter({ attributes: { strength: 10, intuition: 10 } })]);
        if (step.status !== 'cleared') throw new Error('not cleared');
        expect(kind.id).toBe('brush');
        expect(step.succeeded).toBe(true);
        expect(step.found.reduce((sum, one) => sum + one.quantity, 0)).toBe(YIELD_SHARES.success);
    });

    it('gives a reduced yield on a failure, never nothing, and clears the tile either way', () => {
        const { step } = workOut(base, EAST, () => 0, [makeCharacter({ attributes: { strength: 0, intuition: 0 } })]);
        expect(step.status).toBe('cleared');
        if (step.status !== 'cleared') return;
        expect(step.succeeded).toBe(false);
        expect(step.found.reduce((sum, one) => sum + one.quantity, 0)).toBe(YIELD_SHARES.failure);
        expect(isCleared(layerOf(step.base, 0)!, EAST)).toBe(true);
        expect(step.entry).toContain('poor job');
    });

    it('gives extra shares when it is asked to: a base\'s Mining team on a mining clear', () => {
        let current = base;
        for (;;) {
            const step = clearStep({
                base: current, depth: 0, position: EAST, items: ALL_ITEMS, roll: () => 0, extraShares: 1,
                members: [makeCharacter({ attributes: { strength: 0, intuition: 0 } })]
            });
            if (step.status === 'working') { current = step.base; continue; }
            if (step.status !== 'cleared') throw new Error('not cleared');
            expect(step.found.reduce((sum, one) => sum + one.quantity, 0)).toBe(YIELD_SHARES.failure + 1);
            return;
        }
    });

    it('lets the skill rise through use, on a copy of the worker', () => {
        jest.spyOn(Math, 'random').mockReturnValue(0);
        const wren = makeCharacter({ name: 'Wren' });
        const { step } = workOut(base, EAST, () => 0.99, [wren]);
        if (step.status !== 'cleared') throw new Error('not cleared');
        expect(step.worker.skills[kind.skill]?.level).toBe(1);
        expect(wren.skills[kind.skill]).toBeUndefined();
        expect(step.progress.length).toBeGreaterThan(0);
    });

    /* Every clear counting climbed a skill 0 to 6 in 35 clears (the Phase 1 playtest): a third count now. */
    it('counts only some clears as practice', () => {
        expect(CLEAR_PRACTICE).toBeLessThan(0.5);
        jest.spyOn(Math, 'random').mockReturnValue(0.9);
        const wren = makeCharacter({ name: 'Wren' });
        const { step } = workOut(base, EAST, () => 0.99, [wren]);
        if (step.status !== 'cleared') throw new Error('not cleared');
        expect(step.worker.skills[kind.skill]?.level ?? 0).toBe(0);
    });

    it('rolls the same check a node harvest does, against the tile\'s own difficulty', () => {
        expect(asNodeKind(kind)).toMatchObject({ skill: kind.skill, difficulty: kind.difficulty, yields: kind.yields });
    });

    it('refuses a tile that cannot be cleared, and a party with nobody standing', () => {
        expect(clearStep({ base, depth: 0, position: { x: 4, y: 4 }, members: [makeCharacter()], items: ALL_ITEMS }).status)
            .toBe('refused');
        const down = { ...makeCharacter(), currentHealth: 0 };
        expect(clearStep({ base, depth: 0, position: EAST, members: [down], items: ALL_ITEMS }).status).toBe('refused');
    });
});

describe('clearing out past the edge, across open ground', () => {
    /*
     * A tile that blocks, out past the edge with open ground between it and the cleared: the
     * ground a party walks onto before it is cleared, and sees past (`BaseMap.seenTiles`).
     */
    const outPast = (base: Base): Position => {
        for (let ring = 1; ring <= 6; ring++) {
            for (let y = -ring; y < 16 + ring; y++) for (let x = -ring; x < 16 + ring; x++) {
                const at = { x, y };
                if (clearableAt(base, 0, at)) continue;
                const found = clearingRoute(base, 0, at);
                if (found && found.route.length > 1) return at;
            }
        }
        throw new Error('no blocking tile past open ground');
    };
    const base = founded();
    const kindOf = (at: Position) => tileKind(generatedTileAt(base, 0, at).kind)!;

    it('is just the tile, when it can be cleared now', () => {
        expect(clearingRoute(base, 0, EAST)).toEqual({ route: [EAST], kind: clearableAt(base, 0, EAST) });
    });

    it('clears the open ground between first, a step at a time, and then the tile', () => {
        const target = outPast(base);
        const { route, kind } = clearingRoute(base, 0, target)!;
        expect(kind).toEqual(kindOf(target));
        expect(route[route.length - 1]).toEqual(target);
        route.slice(0, -1).forEach(at => expect(kindOf(at).open).toBe(true));
        /* Each is next to the one before it, and can be cleared once that one is. */
        let grown = base;
        route.forEach((at, index) => {
            if (index > 0) expect(Math.abs(at.x - route[index - 1].x) + Math.abs(at.y - route[index - 1].y)).toBe(1);
            expect(clearableAt(grown, 0, at)).not.toBeNull();
            grown = setTile(grown, 0, at, { state: 'cleared' });
        });
    });

    it('is nothing for open ground out past the edge: that is walked to', () => {
        const seen = seenTiles(base, layerOf(base, 0)!);
        const open = [...seen].map(key => { const [x, y] = key.split(',').map(Number); return { x, y }; })
            .find(at => kindOf(at).open && !isCleared(layerOf(base, 0)!, at) && !clearableAt(base, 0, at));
        expect(open).toBeDefined();
        expect(clearingRoute(base, 0, open!)).toBeNull();
        /* And ground already cleared, or that is not in view, has no way to it. */
        expect(clearingRoute(base, 0, { x: 5, y: 5 })).toBeNull();
        expect(clearingRoute(base, 0, { x: 60, y: 5 })).toBeNull();
    });
});
