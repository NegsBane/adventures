/**
 * Gathering — nodes on the overland map, and working them.
 *
 * The node table is checked against the real catalogue and the real world generator, because
 * both are matched loosely: yields by item name, placement by biome.
 */

import { NODE_KINDS, nodeKindById } from '../data/Nodes';
import { nodeAt, liveNodeAt, harvestsLeft, NODE_RATE, HARVESTS_PER_NODE, nodeIdAt } from '../utils/Nodes';
import { harvest, bestGatherer, gatherChance, drawYield } from '../utils/Harvest';
import { PICTURED_KINDS } from '../utils/NodePictures';
import { Biome, BIOMES } from '../../world/types/Biome';
import { tileAtWorld } from '../../world/utils/ChunkGeneration';
import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { getValidSlotsForItem } from '../../character-builder/utils/EquipmentManager';
import { gatheringToolBonus } from '../../items/utils/GatheringTools';
import { keepGrowOnly, createGameSession } from '../../game-map/types/GameSession';
import { makeCharacter } from '../../../test/characterFactory';
import { riverAt } from '../../world/utils/Rivers';

const named = (name: string): Item => {
    const item = ALL_ITEMS.find(one => one.name === name);
    if (!item) throw new Error(`No item called ${name}`);
    return item;
};

const SEED = 12345;

/** Every node in a square of the world, with the tile it is on. */
const survey = (size: number) => {
    const found = [];
    let open = 0;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            if (BIOMES[tileAtWorld(x, y, SEED).biome].passable) open++;
            const node = nodeAt({ x, y }, SEED);
            if (node) found.push({ node, biome: tileAtWorld(x, y, SEED).biome });
        }
    }
    return { found, open };
};

const copperAt = { id: 'node_1_1', kind: nodeKindById('copper_deposit')!, position: { x: 1, y: 1 } };

afterEach(() => jest.restoreAllMocks());

describe('the node table', () => {
    it('yields only things the catalogue has', () => {
        const missing = NODE_KINDS.flatMap(kind => kind.yields.map(one => one.item))
            .filter(name => !ALL_ITEMS.some(item => item.name === name));
        expect(missing).toEqual([]);
    });

    it('draws every kind with a picture of its own', () => {
        expect(NODE_KINDS.map(kind => kind.id).filter(id => !PICTURED_KINDS.includes(id))).toEqual([]);
    });

    it('has something for every biome the party can stand on, and nothing on the ocean', () => {
        Object.values(Biome)
            .filter(biome => BIOMES[biome].passable)
            .forEach(biome => expect(NODE_KINDS.some(kind => kind.biomes.includes(biome))).toBe(true));
        expect(NODE_KINDS.some(kind => kind.biomes.includes(Biome.Ocean))).toBe(false);
    });

    it('covers all four skills, with only the Timber Stand felled by Woodcutting', () => {
        expect(new Set(NODE_KINDS.map(kind => kind.skill))).toEqual(new Set(['mining', 'farming', 'gathering', 'woodcutting']));
        expect(NODE_KINDS.filter(kind => kind.skill === 'woodcutting').map(kind => kind.id)).toEqual(['timber_stand']);
    });
});

describe('where nodes are', () => {
    /** Asked for: about two in every hundred tiles. */
    it('puts about two on every hundred tiles of open ground', () => {
        const { found, open } = survey(200);
        const rate = found.length / open;
        expect(rate).toBeGreaterThan(NODE_RATE * 0.75);
        expect(rate).toBeLessThan(NODE_RATE * 1.25);
    });

    it('puts each kind only where it belongs', () => {
        const { found } = survey(200);
        /* A Fishing Spot belongs on a river too, whatever the land (`world/utils/Rivers.ts`). */
        found.forEach(({ node, biome }) => {
            if (node.kind.id === 'fishing_spot' && riverAt(node.position, SEED)) return;
            expect(node.kind.biomes).toContain(biome);
        });
        expect(found.every(({ biome }) => BIOMES[biome].passable)).toBe(true);
    });

    it('is the same node on the same tile every time', () => {
        const { found } = survey(120);
        found.slice(0, 20).forEach(({ node }) =>
            expect(nodeAt(node.position, SEED)?.kind.id).toBe(node.kind.id));
    });

    it('is gone once its harvests are used up', () => {
        const { found } = survey(120);
        const node = found[0].node;
        expect(node.id).toBe(nodeIdAt(node.position));
        expect(harvestsLeft(node, undefined)).toBe(HARVESTS_PER_NODE);
        expect(liveNodeAt(node.position, SEED, { [node.id]: 2 })).not.toBeNull();
        expect(liveNodeAt(node.position, SEED, { [node.id]: HARVESTS_PER_NODE })).toBeNull();
    });

    /** A save made from an older copy of the session cannot put back what was taken. */
    it('keeps the larger count when two saves meet', () => {
        const session = createGameSession({ partyId: 'p', seed: 1, worldId: 'w', worldPosition: { x: 0, y: 0 } });
        const saved = keepGrowOnly(
            { ...session, harvests: { a: 2, b: 1 } },
            { ...session, harvests: { a: 1, c: 3 } }
        );
        expect(saved.harvests).toEqual({ a: 2, b: 1, c: 3 });
    });
});

describe('working a node', () => {
    it('brings back something from the node on a success, and trains the skill', () => {
        jest.spyOn(Math, 'random').mockReturnValue(0);
        const miner = makeCharacter({ name: 'Bram' });

        /* The die comes up 100; the same roll then draws the first yield. */
        const rolls = [0.99, 0];
        const result = harvest({ who: miner, node: copperAt, items: ALL_ITEMS, roll: () => rolls.shift() ?? 0 });

        expect(result.succeeded).toBe(true);
        expect(result.item?.name).toBe('Copper Ore');
        expect(result.who.inventory.items).toEqual([{ itemId: named('Copper Ore').id, quantity: result.quantity }]);
        expect(result.who.skills.mining?.level).toBe(1);
        expect(miner.skills.mining).toBeUndefined();
        expect(result.entry).toContain('Copper Ore');
    });

    it('brings back two on a roll well clear of what was needed', () => {
        const strong = makeCharacter({ attributes: { strength: 10 } });
        const result = harvest({ who: strong, node: copperAt, items: ALL_ITEMS, roll: () => 0.99 });
        expect(result.quantity).toBe(2);
    });

    it('brings back nothing on a failure', () => {
        const weak = makeCharacter({ attributes: { strength: 0 } });
        const result = harvest({ who: weak, node: copperAt, items: ALL_ITEMS, roll: () => 0 });
        expect(result.succeeded).toBe(false);
        expect(result.item).toBeUndefined();
        expect(result.who.inventory.items).toEqual([]);
    });

    it('draws yields by weight', () => {
        expect(drawYield(copperAt.kind, () => 0)).toBe('Copper Ore');
        expect(drawYield(copperAt.kind, () => 0.999)).toBe('Rough Gems');
    });

    /** The pick counts, so the miner with one beats a stronger one without. */
    it('sends whoever has the best chance, tool included', () => {
        const pickaxe = named('Pickaxe / Mattock');
        const strong = makeCharacter({ id: 'strong', attributes: { strength: 4 } });
        const equipped = makeCharacter({ id: 'equipped', attributes: { strength: 3 }, equipment: { gathering: pickaxe.id } });

        expect(gatherChance(equipped, copperAt.kind, ALL_ITEMS)).toBeGreaterThan(gatherChance(strong, copperAt.kind, ALL_ITEMS));
        expect(bestGatherer([strong, equipped], copperAt.kind, ALL_ITEMS)?.id).toBe('equipped');
    });

    it('never sends somebody who is down', () => {
        const down = makeCharacter({ id: 'down', attributes: { strength: 10 } });
        down.currentHealth = 0;
        const up = makeCharacter({ id: 'up' });
        expect(bestGatherer([down, up], copperAt.kind, ALL_ITEMS)?.id).toBe('up');
    });
});

describe('the gathering slot', () => {
    it('takes picks, spades and knives, and offers every slot a thing fits', () => {
        expect(getValidSlotsForItem(named('Pickaxe / Mattock'))).toEqual(['gathering']);
        expect(getValidSlotsForItem(named('Shovel'))).toEqual(['main_hand', 'off_hand', 'gathering']);
        expect(getValidSlotsForItem(named('Herbal pouch (foraging use)'))).toEqual(['container', 'gathering']);
        expect(getValidSlotsForItem(named('Pig-faced Bascinet'))).toEqual(['head']);
    });

    it('helps only the skills it is for', () => {
        expect(gatheringToolBonus(named('Pickaxe / Mattock'), 'mining')).toBe(3);
        expect(gatheringToolBonus(named('Pickaxe / Mattock'), 'farming')).toBe(0);
        expect(gatheringToolBonus(named('Pitchfork'), 'farming')).toBe(3);
        expect(gatheringToolBonus(named('Hunting knife / Skinning knife'), 'gathering')).toBe(2);
    });
});
