/**
 * Crude tools: the way into crafting for a party with nothing.
 *
 * Every tool role had only tools that needed tools of their own, in loops: a hearth's bellows
 * need leather, leather needs curing salt, salt needs a pot to boil in, and a pot is forged at a
 * hearth. These tests hold the fix: a crude tool for each role, made from raw materials alone,
 * wearing out so the proper tool is still worth making — and that nothing anybody adds to the
 * recipes can close a loop again without a test failing.
 */

import { smithyFor, TOOL_ROLES, ToolRole } from '../data/Smithy';
import { RECIPES } from '../data/Recipes';
import { make, toolFor, toolOptions } from '../utils/Workshop';
import { NODE_KINDS } from '../../gathering/data/Nodes';
import { TILE_KINDS, tileKind } from '../../bases/data/TileKinds';
import { TOOL_TIERS, bestTool, toolShortfall, crudeToolFor } from '../../bases/data/Tools';
import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { withTiers } from '../../items/utils/Tiers';
import { wearOne, wearsOut, usesLeft } from '../../items/utils/Wear';
import { isGatheringTool } from '../../items/utils/GatheringTools';
import { rollChestContents } from '../../game-map/utils/Loot';
import { clearStep } from '../../bases/utils/Clearing';
import { createBase } from '../../bases/utils/Founding';
import { generatedTileAt } from '../../bases/data/BaseMap';
import { Biome } from '../../world/types/Biome';
import { Character } from '../../character-builder/types/Character';
import { createRng } from '../../../shared/utils/Rng';
import { makeCharacter } from '../../../test/characterFactory';

const ITEMS = withTiers(ALL_ITEMS);
const BLUEPRINTS = smithyFor(ITEMS);
const named = (name: string): Item => ITEMS.find(one => one.name === name && !one.id.includes('~'))!;
const CRUDE = ALL_ITEMS.filter(wearsOut);

const carrying = (name: string, pack: Array<[string, number]>): Character => {
    const who = makeCharacter({ id: name.toLowerCase(), name });
    return { ...who, equipment: {}, inventory: { ...who.inventory, items: pack.map(([item, quantity]) => ({ itemId: named(item).id, quantity })) } };
};

/** Everything gathered: off the overland's nodes, and off a base's ground with what tools are to hand. */
const reachableFromNothing = (): Set<string> => {
    const have = new Set<string>();
    NODE_KINDS.forEach(kind => kind.yields.forEach(one => have.add(one.item)));
    const roleOk = (role: ToolRole) => TOOL_ROLES[role].items.some(name => have.has(name));
    const tierHeld = (tool: keyof typeof TOOL_TIERS) =>
        Math.max(0, ...TOOL_TIERS[tool].filter(one => [...have].some(name => one.words.test(name))).map(one => one.tier));
    for (let changed = true; changed;) {
        changed = false;
        const add = (name: string) => { if (!have.has(name)) { have.add(name); changed = true; } };
        TILE_KINDS.forEach(kind => {
            if (kind.closed || (kind.tool && tierHeld(kind.tool) < kind.tier)) return;
            kind.yields.forEach(one => add(one.item));
        });
        BLUEPRINTS.forEach(bp => {
            if (bp.consumes.every(one => have.has(one.item)) && bp.tools.every(roleOk)) add(bp.name);
        });
        RECIPES.forEach(recipe => { if (recipe.ingredients.every(one => have.has(one))) add(recipe.name); });
    }
    return have;
};

describe('the way into crafting', () => {
    it('has a crude tool in every role but the few made from what crude tools make', () => {
        const without = (Object.keys(TOOL_ROLES) as ToolRole[])
            .filter(role => !TOOL_ROLES[role].items.some(name => wearsOut(named(name))));
        expect(without.sort()).toEqual(['alchemy', 'pliers', 'tinkering', 'wagonwright']);
    });

    it('makes every crude tool from gathered things alone, with no tools, and lists it last in its roles', () => {
        const gathered = new Set(NODE_KINDS.flatMap(kind => kind.yields.map(one => one.item)));
        CRUDE.forEach(item => {
            const bp = BLUEPRINTS.find(one => one.name === item.name)!;
            expect(bp).toBeDefined();
            expect(bp.tools).toEqual([]);
            bp.consumes.forEach(one => expect(gathered.has(one.item)).toBe(true));
        });
        Object.values(TOOL_ROLES).forEach(role => {
            const firstCrude = role.items.findIndex(name => wearsOut(named(name)));
            if (firstCrude >= 0) expect(role.items.slice(firstCrude).every(name => wearsOut(named(name)))).toBe(true);
        });
    });

    it('reaches every recipe from nothing: no loop in the recipes, and none can be added unnoticed', () => {
        const have = reachableFromNothing();
        const stuck = BLUEPRINTS.filter(bp => !have.has(bp.name)).map(bp => bp.name);
        expect(stuck).toEqual([]);
        (Object.keys(TOOL_ROLES) as ToolRole[]).forEach(role =>
            expect(TOOL_ROLES[role].items.some(name => have.has(name))).toBe(true));
        /* The reported loop, closed: a hearth, leather, curing salt and a pot to boil in. */
        ['Bellows', 'Leather', 'Salt (for curing meat)', 'Cooking pot / Kettle', 'Iron ingots / Bars', 'Pickaxe / Mattock']
            .forEach(name => expect(have.has(name)).toBe(true));
    });

    it('is never sold, never found in a chest, and never worn in the gathering slot', () => {
        CRUDE.forEach(item => expect(isGatheringTool(item)).toBe(false));
        for (let i = 0; i < 300; i++) {
            const chest = rollChestContents({ rng: createRng(`chest-${i}`), catalog: ITEMS, difficulty: 3 });
            expect(chest.some(wearsOut)).toBe(false);
        }
    });
});

describe('a crude tool offered in a recipe', () => {
    it('splits a role into its proper tools and its crude stand-in', () => {
        const hammer = toolOptions('hammer', ITEMS);
        expect(hammer.proper).toEqual(['Hammer', 'Smithing tools (miniature forge kit)']);
        expect(hammer.crude?.name).toBe('Crude stone hammer');
        expect(toolOptions('pliers', ITEMS)).toEqual({ proper: ['Pliers'], crude: null });
    });
});

describe('a crude tool in use', () => {
    it('is taken only when nothing better is to hand', () => {
        const both = carrying('Ann', [['Crude stone hammer', 1], ['Hammer', 1]]);
        expect(toolFor('hammer', [both], ITEMS)?.name).toBe('Hammer');
        expect(toolFor('hammer', [carrying('Bo', [['Crude stone hammer', 1]])], ITEMS)?.name).toBe('Crude stone hammer');
    });

    it('is not swapped for the tool the craft has just made', () => {
        /* Forging a hammer with a stone one: it is the stone hammer that did the work. */
        const recipe = BLUEPRINTS.find(one => one.name === 'Hammer')!;
        const ann = carrying('Ann', [['Iron ingots / Bars', 2], ['Timber', 2], ['Crude clay forge', 1], ['Crude stone anvil', 1], ['Crude stone hammer', 1]]);
        const done = make({ crafter: ann, party: [ann], blueprint: recipe, items: ITEMS, roll: () => 0.99 });
        expect(done.made?.name).toMatch(/Hammer/);
        const after = done.changed.find(one => one.id === 'ann')!;
        expect(usesLeft(after, named('Crude stone hammer'))).toBe(named('Crude stone hammer').wearsOut! - 1);
    });

    it('wears with each craft attempt, success or not, once even when it fills two roles, and breaks at the last', () => {
        /* Nails forged with a hammer for the blows and a mallet to set them: the stone hammer is both. */
        const recipe = { ...BLUEPRINTS.find(one => one.name === 'Nails / Rivets')!, tools: ['hearth', 'anvil', 'hammer', 'mallet'] as ToolRole[] };
        const stock: Array<[string, number]> = [['Iron ingots / Bars', 20], ['Timber', 20], ['Crude clay forge', 1], ['Crude stone anvil', 1], ['Crude stone hammer', 1]];
        let ann = carrying('Ann', stock);
        const forge = named('Crude clay forge');
        const hammer = named('Crude stone hammer');
        const uses = forge.wearsOut!;
        expect(hammer.wearsOut).toBe(uses);
        for (let attempt = 1; attempt <= uses; attempt++) {
            const done = make({ crafter: ann, party: [ann], blueprint: recipe, items: ITEMS, roll: () => (attempt % 2 ? 0.99 : 0.01) });
            expect(done.ok).toBe(true);
            ann = done.changed.find(one => one.id === ann.id)!;
            if (attempt < uses) {
                expect(usesLeft(ann, forge)).toBe(uses - attempt);
                /* Once an attempt, though it fills two roles. */
                expect(usesLeft(ann, hammer)).toBe(uses - attempt);
                expect(done.broke).toEqual([]);
            } else {
                expect(done.broke).toEqual(expect.arrayContaining(['Crude clay forge', 'Crude stone hammer', 'Crude stone anvil']));
                expect(done.entry).toMatch(/The crude clay forge breaks\./);
                expect(ann.inventory.items.some(one => one.itemId === forge.id)).toBe(false);
            }
        }
    });

    it('leaves a proper tool alone, and a stack breaks one copy at a time', () => {
        const proper = carrying('Cy', [['Hammer', 1]]);
        expect(wearOne(proper, named('Hammer')).who).toBe(proper);
        const pot = named('Crude stone pot');
        let stack = carrying('Di', [['Crude stone pot', 2]]);
        for (let i = 0; i < pot.wearsOut!; i++) stack = wearOne(stack, pot).who;
        const entry = stack.inventory.items.find(one => one.itemId === pot.id)!;
        expect(entry.quantity).toBe(1);
        expect(usesLeft(stack, pot)).toBe(pot.wearsOut);
    });
});

describe('a crude clearing tool', () => {
    const base = createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Hills, worldSeed: 12345, day: 3, bases: [] });
    /* A tile by the cleared start that takes a pickaxe. */
    const rock = Array.from({ length: 16 }, (_, y) => ({ x: 16, y }))
        .find(at => tileKind(generatedTileAt(base, 0, at).kind)?.tool === 'pickaxe' && tileKind(generatedTileAt(base, 0, at).kind)?.tier === 1)!;

    it('clears ground as the first tier of its kind, from a pack only, and never digs a way down', () => {
        const source = (members: Character[], stored?: Record<string, number>) => ({ members, items: ITEMS, stored });
        const crude = carrying('Ann', [['Crude stone pickaxe', 1]]);
        expect(bestTool('pickaxe', source([crude])).tier).toBe(1);
        expect(toolShortfall('pickaxe', 1, source([crude]))).toBeNull();
        expect(toolShortfall('pickaxe', 1, source([crude]), { crude: false })).not.toBeNull();
        expect(toolShortfall('pickaxe', 1, source([carrying('Bo', [])], { [named('Crude stone pickaxe').id]: 1 }))).not.toBeNull();
        expect(crudeToolFor('pickaxe', 1, source([crude, carrying('Cy', [['Pickaxe / Mattock', 1]])]))).toBeNull();
        expect(crudeToolFor('pickaxe', 1, source([crude]))?.holder.id).toBe('ann');
    });

    it('wears with each tile it clears, on whoever carries it', () => {
        expect(rock).toBeDefined();
        const digger = carrying('Ann', []);
        const holder = carrying('Bo', [['Crude stone pickaxe', 1]]);
        let current = base;
        for (;;) {
            const step = clearStep({ base: current, depth: 0, position: rock, members: [digger, holder], items: ITEMS, roll: () => 0.5 });
            if (step.status === 'working') { current = step.base; continue; }
            expect(step.status).toBe('cleared');
            if (step.status !== 'cleared') return;
            expect(step.toolHolder?.id).toBe('bo');
            expect(usesLeft(step.toolHolder!, named('Crude stone pickaxe'))).toBe(named('Crude stone pickaxe').wearsOut! - 1);
            break;
        }
    });
});
