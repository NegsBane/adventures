/**
 * The far country around a place under the sky: what the stage shows beyond a town's last
 * houses — rolling ground, woods, hills, mountains at the horizon, or the sea.
 *
 * The stage builds it (the engine's `Backdrop`); the game only says what the map has there, so
 * that a harbour looks out to sea on its sea side and a town below the mountains sees them. A
 * town is one tile of the map and a few hundred meters of streets, so its view does not measure
 * the map out: the next tiles are what lies before the gates, and a day's walk away is the
 * horizon.
 */

import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';

/** The kind of country at a tile of the map. */
export type BiomeAt = (position: Position) => Biome;

/**
 * Where the place stands, and what there is in the eight directions from it — from the north on,
 * clockwise — nearby, farther away and at the horizon. The words are the biomes' own.
 */
export interface Country {
    here: string;
    near: string[];
    mid: string[];
    far: string[];
    [key: string]: string | string[];
}

/** North first, then clockwise: `y` grows to the south, as on the map. */
const WAYS: Array<[number, number]> = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

/** How many tiles away each ring looks. */
const NEAR = [1, 2, 3];
const MID = [4, 6, 8];
const FAR = [10, 13, 16, 20, 24];

/** The tiles looked at in one direction: along it, and a little to both sides the farther out. */
const tilesToward = (from: Position, [dx, dy]: [number, number], steps: number[]): Position[] => steps.flatMap(far => {
    const aside = Math.round(far / 4);
    const at = { x: from.x + dx * far, y: from.y + dy * far };
    return aside === 0 ? [at] : [at, { x: at.x - dy * aside, y: at.y + dx * aside }, { x: at.x + dy * aside, y: at.y - dx * aside }];
});

/** How much of each kind there is among some tiles, as shares of one. */
const shares = (tiles: Position[], biomeAt: BiomeAt): Map<Biome, number> => {
    const count = new Map<Biome, number>();
    tiles.forEach(tile => {
        const biome = biomeAt(tile);
        count.set(biome, (count.get(biome) ?? 0) + 1 / tiles.length);
    });
    return count;
};

const most = (count: Map<Biome, number>): Biome => [...count].sort((a, b) => b[1] - a[1])[0][0];

/**
 * What is seen in one direction at some distance. Whatever stands highest is seen over the rest:
 * a quarter of mountains makes a skyline of them, and at the horizon hills do the same.
 */
const seen = (count: Map<Biome, number>, horizon: boolean): Biome => {
    if ((count.get(Biome.Mountains) ?? 0) >= (horizon ? 0.25 : 0.34)) return Biome.Mountains;
    if (horizon && (count.get(Biome.Hills) ?? 0) >= 0.25 && (count.get(Biome.Ocean) ?? 0) < 0.5) return Biome.Hills;
    return most(count);
};

/** The country around the tile where a place stands. */
export const countryAround = (at: Position, biomeAt: BiomeAt): Country => ({
    here: biomeAt(at),
    near: WAYS.map(way => most(shares(tilesToward(at, way, NEAR), biomeAt))),
    mid: WAYS.map(way => seen(shares(tilesToward(at, way, MID), biomeAt), false)),
    far: WAYS.map(way => seen(shares(tilesToward(at, way, FAR), biomeAt), true))
});
