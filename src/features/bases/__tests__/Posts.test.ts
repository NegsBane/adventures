/**
 * Where the stationed are (`utils/Posts.ts`). The miner and the lumberjack stood in the kitchen all
 * day, where the party had left them, and in its way (found in play, 2026-12-30): by day whoever has
 * a role is at their work, at night by the fire, and never in a door or a passage.
 */

import { postsOf } from '../utils/Posts';
import { createBase } from '../utils/Founding';
import { setTile, startingLayout } from '../utils/BaseTiles';
import { assignPurpose, detectBuildings } from '../utils/Buildings';
import { planTile } from '../utils/Blueprints';
import { materialChoice, tileRecipe } from '../data/TileRecipes';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { makeCharacter } from '../../../test/characterFactory';

const at = (x: number, y: number): Position => ({ x, y });
const stride = (a: Position, b: Position) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const founded = (): Base => createBase({ partyId: 'p', position: at(40, -12), biome: Biome.Forest, worldSeed: 12345, day: 3, bases: [] });
const put = (base: Base, spot: Position, recipe: string, variant?: string, depth = 0): Base => {
    const choice = tileRecipe(recipe)!.materials.find(one => !variant || one.id === variant)!;
    return setTile(base, depth, spot, { state: 'built', built: choice.cell, recipe, variant: choice.id });
};
const with_ = (base: Base, ...people: Array<[string, string | null, Position?]>): Base => ({
    ...base, prestige: 15, stationed: people.map(([characterId, role, left]) => ({ characterId, since: 3, at: left ?? at(1, 1), role }))
});
const people = new Map(['ann', 'bo', 'cy', 'dee', 'eve', 'fay'].map(id => [id, makeCharacter({ id, name: id })]));
const day = (base: Base) => postsOf(base, { people, night: false });
const night = (base: Base) => postsOf(base, { people, night: true });

/** A kitchen from (1, 1) to (5, 5), nine tiles inside, its door in the south at (3, 5). */
const kitchen = (): Base => {
    let base = founded();
    for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) {
        if (x > 1 && x < 5 && y > 1 && y < 5) continue;
        base = x === 3 && y === 5 ? put(base, at(x, y), 'door') : put(base, at(x, y), 'wall', 'timber');
    }
    base = put(put(base, at(2, 2), 'hearth'), at(4, 2), 'table');
    return assignPurpose(base, detectBuildings(base)[0].id, 'kitchen');
};

describe('by day', () => {
    it('whoever works is at their work, and is seen doing it', () => {
        let base = put(put(founded(), at(12, 3), 'lumber_yard'), at(3, 12), 'clay_pit');
        base = with_(base, ['ann', 'lumberjack'], ['bo', 'miner'], ['cy', null, at(1, 1)]);
        const posts = day(base);
        expect(posts.get('ann')).toMatchObject({ place: at(12, 3), work: 'chop' });
        expect(stride(posts.get('ann')!.at, at(12, 3))).toBe(1);
        expect(posts.get('bo')).toMatchObject({ place: at(3, 12), work: 'dig' });
        /* Nobody's work: where they were left. */
        expect(posts.get('cy')).toEqual({ at: at(1, 1) });
    });

    it('several share the places there are, each on a tile of their own', () => {
        const base = with_(put(put(founded(), at(12, 3), 'lumber_yard'), at(3, 12), 'lumber_yard'), ['ann', 'lumberjack'], ['bo', 'lumberjack'], ['cy', 'lumberjack']);
        const posts = [...day(base).values()];
        expect(posts.map(one => one.place)).toEqual([at(12, 3), at(3, 12), at(12, 3)]);
        expect(new Set(posts.map(one => `${one.at.x},${one.at.y}`)).size).toBe(3);
    });

    it('a Builder is at what is built next, and whose work lies below is at the way down', () => {
        const wall = tileRecipe('wall')!;
        const planned = planTile({ base: put(founded(), at(12, 12), 'stairway'), depth: 0, position: at(4, 12), recipe: wall, choice: materialChoice(wall, 'timber')! });
        const deep: Base = { ...planned, layers: [...planned.layers!, { depth: 1, underground: true, chunks: {} }] };
        const base = with_(put(deep, at(5, 5), 'quarry', undefined, 1), ['ann', 'builder'], ['bo', 'miner']);
        const posts = day(base);
        expect(posts.get('ann')).toMatchObject({ place: at(4, 12), work: 'build' });
        expect(posts.get('bo')!.place).toEqual(at(12, 12));
        expect(posts.get('bo')!.work).toBeUndefined();
    });

    it('a Cook is at the hearth, and only as many stand in a room as leave it room', () => {
        const posts = day(with_(kitchen(), ['ann', 'cook'], ['bo', null, at(3, 4)], ['cy', null, at(3, 3)], ['dee', null, at(4, 4)]));
        const inside = [...posts.values()].filter(one => one.at.x > 1 && one.at.x < 5 && one.at.y > 1 && one.at.y < 5);
        expect(posts.get('ann')!.place).toEqual(at(2, 2));
        /* Seven free tiles: two may stand there. Nobody right before the door, wherever they were left. */
        expect(inside).toHaveLength(2);
        expect([...posts.values()].some(one => one.at.x === 3 && (one.at.y === 4 || one.at.y === 5 || one.at.y === 6))).toBe(false);
        expect(posts.size).toBe(4);
    });

    it('nobody closes a passage', () => {
        /* A lane one tile wide between two walls. */
        let base = founded();
        [1, 2, 3, 4].forEach(y => { base = put(put(base, at(2, y), 'wall', 'timber'), at(4, y), 'wall', 'timber'); });
        const post = day(with_(base, ['ann', null, at(3, 2)])).get('ann')!;
        expect(post.at.x === 3 && post.at.y >= 1 && post.at.y <= 4).toBe(false);
    });

    it('who is down does no work', () => {
        const hurt = new Map(people).set('ann', { ...people.get('ann')!, currentHealth: 0 });
        const base = with_(put(founded(), at(12, 3), 'lumber_yard'), ['ann', 'lumberjack', at(1, 1)]);
        expect(postsOf(base, { people: hurt, night: false }).get('ann')).toEqual({ at: at(1, 1) });
    });
});

describe('at night', () => {
    it('they are at the fire, the hearth or the table, but for the watch', () => {
        const base = with_(put(kitchen(), at(13, 2), 'watchtower'), ['ann', 'watch'], ['bo', 'cook'], ['cy', null], ['dee', 'builder']);
        const posts = night(base);
        expect(posts.get('ann')!.at).toEqual(at(13, 2));
        const fires = [startingLayout().campfire, at(2, 2), at(4, 2)];
        ['bo', 'cy', 'dee'].forEach(id => {
            expect(fires.some(fire => stride(fire, posts.get(id)!.at) === 1)).toBe(true);
            expect(posts.get(id)!.work).toBeUndefined();
        });
        /* Not where the party arrives. */
        [...posts.values()].forEach(one => expect(stride(one.at, startingLayout().exit)).toBeGreaterThan(0));
    });
});
