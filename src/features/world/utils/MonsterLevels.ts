/**
 * What level monsters are, by where they live.
 *
 * The rule, as the player can work it out on the map: at the starting point they are of level 1, and for
 * every four chunks from there, in any direction, of one level more. The first floor of a dungeon is one level
 * above the land around its door, and every second floor below adds another: floors 1 and 2 are the same,
 * floors 3 and 4 one worse, floors 5 and 6 two. There is no end to it, neither outward nor down.
 *
 * It says nothing of the party. A level that went along with the party's own made every wolf as strong as
 * whoever met it, and going far away or staying at home was the same.
 *
 * ## Not the same as `Danger.dangerAt`
 *
 * That one is measured from (0, 0), and the *shape* of the world is drawn from it: how many people a town has,
 * how many floors a ruin, who sits at its bottom. Changing it would move all of that in every world there is.
 * So it stays what it was, and whoever fights gets their level from here.
 */

import { Position } from '../../room-editor/types/Room';
import { World } from '../types/World';
import { CHUNK_SIZE, findSpawnTile } from './ChunkGeneration';

/** Chunks of the land that add one level. */
export const CHUNKS_PER_LEVEL = 4;

/** Floors of a dungeon that add one level. */
export const FLOORS_PER_LEVEL = 2;

/** How many whole chunks a place is from the start, eight ways: as the party walks. */
export const chunksFromStart = (at: Position, start: Position): number =>
    Math.floor(Math.max(Math.abs(at.x - start.x), Math.abs(at.y - start.y)) / CHUNK_SIZE);

/** The level of what lives on the land at a place. */
export const monsterLevelAt = (at: Position, start: Position): number =>
    1 + Math.floor(chunksFromStart(at, start) / CHUNKS_PER_LEVEL);

/** The level of what lives on a dungeon's floor, 1 for its first, under land of this level. */
export const floorLevel = (landLevel: number, floor: number): number =>
    landLevel + 1 + Math.floor((Math.max(1, floor) - 1) / FLOORS_PER_LEVEL);

/** How many tiles from here the next level begins, along the way the party has come. */
export const tilesToNextLevel = (at: Position, start: Position): number => {
    const step = CHUNKS_PER_LEVEL * CHUNK_SIZE;
    const distance = Math.max(Math.abs(at.x - start.x), Math.abs(at.y - start.y));
    return step - (distance % step);
};

/*
 * Where each world begins. A world says it itself (`World.origin`), and older ones may begin elsewhere than one
 * made from the same seed today; but who holds only the seed, as a base does, has to work it out, which takes a search.
 */
const starts = new Map<number, Position>();

/** Remembers where a world that was loaded begins. */
export const knowStart = (world: Pick<World, 'seed' | 'origin'>): void => { starts.set(world.seed, world.origin); };

/** Where the world of a seed begins. */
export const startOf = (seed: number): Position => {
    const known = starts.get(seed);
    if (known) return known;
    const found = findSpawnTile(seed);
    starts.set(seed, found);
    return found;
};
