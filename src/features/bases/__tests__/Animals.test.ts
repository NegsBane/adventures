/**
 * Farm animals: pens found from fences and a gate, room in coops, pens and barns, penning an
 * animal at a base, what the animals give tended by Farmhands (and nothing from a broken pen),
 * taming a wild one on the overland, and livestock in town.
 */

import { roomFor, housed, penRefusal, penAnimal, tendAnimals } from '../utils/Animals';
import { detectPens } from '../utils/Buildings';
import { tame, tameableKind, TAME_ATTEMPTS } from '../utils/Taming';
import { roleSlots, PRODUCER_SLOTS } from '../utils/Roles';
import { goodsOf } from '../utils/Goods';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { tileRecipe } from '../data/TileRecipes';
import { ANIMALS, Animal, AnimalKind, COOP_ROOM, PEN_TILES_EACH, BARN_ROOM } from '../data/Animals';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { NODE_KINDS } from '../../gathering/data/Nodes';
import { liveNodeAt, withRemoved, nodeIdAt, ResourceNode } from '../../gathering/utils/Nodes';
import { serviceFor } from '../../trade/utils/Services';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (): Base => createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Grassland, worldSeed: 12345, day: 0, bases: [] });
const built = (recipe: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    return { state: 'built', built: def.materials[0].cell, recipe, variant: def.materials[0].id };
};
/* A fence ring from one corner to the other, a gate in its south side. */
const pen = (base: Base, from: Position, to: Position, gate = true): Base => {
    let out = base;
    const gateAt = { x: Math.floor((from.x + to.x) / 2), y: to.y };
    for (let x = from.x; x <= to.x; x++) for (let y = from.y; y <= to.y; y++) {
        if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
        out = setTile(out, 0, { x, y }, gate && x === gateAt.x && y === gateAt.y ? built('fence_gate') : built('fence'));
    }
    return out;
};
const animal = (kind: AnimalKind, n: number): Animal => ({ id: `${kind}${n}`, kind, since: 0 });
const keep = (base: Base, ...animals: Animal[]): Base => ({ ...base, animals });
const hob = (): Character => ({ ...makeCharacter({ id: 'hob', name: 'Hob' }), currentHealth: 20, maxHealth: 20 });
const farmhand = (base: Base): Base => ({ ...base, stationed: [{ characterId: 'hob', since: 0, at: { x: 1, y: 1 }, role: 'farmhand' } as BaseStation] });

describe('Homes', () => {
    it('finds a pen in fences closed round open ground with a gate, and none without the gate, or with a fence broken', () => {
        const base = pen(founded(), { x: 1, y: 1 }, { x: 6, y: 6 });
        const found = detectPens(base);
        expect(found).toHaveLength(1);
        expect(found[0].interior).toHaveLength(16);
        expect(detectPens(pen(founded(), { x: 1, y: 1 }, { x: 6, y: 6 }, false))).toHaveLength(0);
        const broken = setTile(base, 0, { x: 1, y: 3 }, { ...built('fence'), state: 'broken' });
        expect(detectPens(broken)).toHaveLength(0);
    });

    it('has room for hens by the coop, for the rest by the pen, and for cattle by the barns in pens', () => {
        expect(roomFor(founded())).toEqual({ hens: 0, pens: 0, cattle: 0 });
        expect(roomFor(setTile(founded(), 0, { x: 8, y: 8 }, built('coop'))).hens).toBe(COOP_ROOM);
        const fenced = pen(founded(), { x: 1, y: 1 }, { x: 6, y: 6 });
        expect(roomFor(fenced).pens).toBe(Math.floor(16 / PEN_TILES_EACH));
        expect(roomFor(fenced).cattle).toBe(0);
        const barned = setTile(fenced, 0, { x: 2, y: 2 }, built('barn'));
        expect(roomFor(barned).pens).toBe(Math.floor(15 / PEN_TILES_EACH));
        expect(roomFor(barned).cattle).toBe(Math.min(Math.floor(15 / PEN_TILES_EACH), BARN_ROOM));
    });

    it('gives a Farmhand places at each coop and pen', () => {
        const homes = setTile(pen(founded(), { x: 1, y: 1 }, { x: 6, y: 6 }), 0, { x: 9, y: 9 }, built('coop'));
        expect(roleSlots(homes, 'farmhand')).toBe(2 * PRODUCER_SLOTS);
    });
});

describe('Penning', () => {
    it('pens an animal at the base, where there is room for its kind', () => {
        const base = pen(founded(), { x: 1, y: 1 }, { x: 6, y: 6 });
        expect(penRefusal(base, 'sheep', false)).toContain('has to be at');
        expect(penRefusal(base, 'sheep', true)).toBeNull();
        expect(penRefusal(base, 'hens', true)).toContain('coop');
        expect(penRefusal(base, 'cattle', true)).toContain('barn');
        const full = keep(base, ...[1, 2, 3, 4].map(n => animal('sheep', n)));
        expect(penRefusal(full, 'pigs', true)).toContain('pen with room');
        const penned = penAnimal(base, animal('sheep', 1), 9);
        expect(penned.animals).toEqual([{ id: 'sheep1', kind: 'sheep', since: 9 }]);
    });
});

describe('What they give', () => {
    const people = new Map([['hob', hob()]]);
    const flock = () => keep(farmhand(pen(founded(), { x: 1, y: 1 }, { x: 6, y: 6 })), animal('sheep', 1), animal('sheep', 2));

    it('gives its kind’s goods into the store, tended by a Farmhand, with no feed', () => {
        const ran = tendAnimals({ base: flock(), from: 0, to: 20, people, items: ALL_ITEMS });
        const total = [...ran.made.values()].reduce((sum, one) => sum + one, 0);
        expect(total).toBeGreaterThanOrEqual(Math.floor(2 * ANIMALS.sheep.perDay * 20 * 0.9));
        [...ran.made.keys()].forEach(name => expect(ANIMALS.sheep.makes.map(([one]) => one)).toContain(name));
        expect(Object.values(goodsOf(ran.base).items).reduce((sum, one) => sum + one, 0)).toBe(total);
        expect(ran.note).toBeNull();
    });

    it('gives nothing with nobody tending, and nothing from a pen with a fence broken', () => {
        const untended = tendAnimals({ base: { ...flock(), stationed: [] }, from: 0, to: 20, people, items: ALL_ITEMS });
        expect(untended.made.size).toBe(0);
        expect(untended.note).toContain('Nobody tends');
        const broken = setTile(flock(), 0, { x: 1, y: 3 }, { ...built('fence'), state: 'broken' });
        expect(housed(broken).sheep).toBe(0);
        const loose = tendAnimals({ base: broken, from: 0, to: 20, people, items: ALL_ITEMS });
        expect(loose.made.size).toBe(0);
        expect(loose.note).toContain('no home');
    });
});

describe('Taming', () => {
    const nodeOf = (kind: AnimalKind): ResourceNode => ({ id: nodeIdAt({ x: 3, y: 4 }), kind: NODE_KINDS.find(one => one.id === kind)!, position: { x: 3, y: 4 } });
    const members = [{ ...makeCharacter({ id: 'wren', name: 'Wren' }), currentHealth: 20, maxHealth: 20 }];

    it('is for the overland’s Cattle, Sheep, Hens and Pigs, and nothing else: horses are bought', () => {
        expect(['cattle', 'sheep', 'hens', 'pigs'].map(id => tameableKind({ ...nodeOf('sheep'), kind: NODE_KINDS.find(one => one.id === id)! }))).toEqual(['cattle', 'sheep', 'hens', 'pigs']);
        expect(tameableKind({ ...nodeOf('sheep'), kind: NODE_KINDS.find(one => one.id === 'game_trail')! })).toBeNull();
    });

    it('takes two tries going one way to settle it, three at most, and gives the animal on a win', () => {
        const attemptLines = (lines: string[]) => lines.filter(line => / (gentles|spooks) the /.test(line)).length;
        const low = tame({ node: nodeOf('cattle'), members, items: ALL_ITEMS, day: 5, id: 'a1', roll: () => 0.01 });
        const high = tame({ node: nodeOf('cattle'), members, items: ALL_ITEMS, day: 5, id: 'a1', roll: () => 0.99 });
        expect(attemptLines(low.lines)).toBe(2);
        expect(attemptLines(high.lines)).toBe(2);
        expect(low.tamed).not.toBe(high.tamed);
        const won = low.tamed ? low : high;
        expect(won.animal).toEqual({ id: 'a1', kind: 'cattle', since: 5 });
        expect((low.tamed ? high : low).animal).toBeNull();
        /* Never more than three. */
        let flip = 0;
        const mixed = tame({ node: nodeOf('cattle'), members, items: ALL_ITEMS, day: 5, id: 'a2', roll: () => ((flip++ % 2) ? 0.99 : 0.01) });
        expect(attemptLines(mixed.lines)).toBeLessThanOrEqual(TAME_ATTEMPTS);
    });

    it('takes the node off the map for good once it is recorded in the world', () => {
        const kind = NODE_KINDS.find(one => one.id === 'sheep')!;
        /* A sheep node somewhere on a grassland world, found by looking. */
        let found: ResourceNode | null = null;
        for (let i = 0; i < 20000 && !found; i++) {
            const node = liveNodeAt({ x: i % 200, y: Math.floor(i / 200) }, 4242, undefined);
            if (node?.kind.id === kind.id) found = node;
        }
        expect(found).not.toBeNull();
        expect(liveNodeAt(found!.position, 4242, withRemoved(undefined, [found!.id]))).toBeNull();
    });
});

describe('Livestock in town', () => {
    it('is sold tame by the drover, every kind, and sheep by the shepherd', () => {
        expect(serviceFor('drover')?.livestock).toEqual(['hens', 'sheep', 'cattle', 'pigs']);
        expect(serviceFor('shepherd')?.livestock).toEqual(['sheep']);
    });
});
