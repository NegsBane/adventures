/**
 * The overland, as the engine lays it out: a tile of the map is sixteen meters of country, and a
 * chunk is what the engine asks for as the party comes near it. There is no edge to walk into —
 * new chunks rise ahead and old ones are let go behind.
 */

import { Biome } from '../../world/types/Biome';
import { hashSeed } from '../../../shared/utils/Rng';
import { WorldLocation } from '../../world/types/World';
import { CHUNK_SIZE, SEA_LEVEL, TerrainTile } from '../../world/utils/ChunkGeneration';
import { WeatherKind } from '../../world/types/Weather';
import { ResourceNode } from '../../gathering/utils/Nodes';
import { Position } from '../../room-editor/types/Room';
import { Order } from '../types';

/** One tile and what stands on it. */
export interface LandTile {
    tile: TerrainTile;
    location: WorldLocation | null;
    node: ResourceNode | null;
}
export type LandAt = (position: Position) => LandTile;

/** The engine's own order (`Land.h`). */
const BIOMES: Biome[] = [
    Biome.Ocean, Biome.Coast, Biome.Grassland, Biome.Forest, Biome.Hills,
    Biome.Mountains, Biome.Desert, Biome.Swamp, Biome.Tundra
];

/** What can stand on a tile. The first is nothing. */
export const LAND_LEGEND = ['', 'site_city', 'site_dungeon', 'site_poi', 'site_base', 'node_ore', 'node_herbs', 'node_wood', 'grain_field', 'coop'];

const siteOf = (location: WorldLocation): string => (LAND_LEGEND.includes(`site_${location.kind}`) ? `site_${location.kind}` : 'site_poi');

const nodeWord = (node: ResourceNode): string => {
    switch (node.kind.skill) {
        case 'mining': return 'node_ore';
        case 'woodcutting': return 'node_wood';
        case 'farming': return /grain|garden/.test(node.kind.id) ? 'grain_field' : 'coop';
        default: return /tree|deadfall|timber/.test(node.kind.id) ? 'node_wood' : 'node_herbs';
    }
};

export const wordOn = ({ location, node }: LandTile): string => (location ? siteOf(location) : node ? nodeWord(node) : '');

/** How high a tile stands, in the engine's bytes: 128 is the sea. */
export const heightOf = (elevation: number): number => (elevation < SEA_LEVEL
    ? Math.max(0, Math.round(128 * elevation / SEA_LEVEL))
    : Math.min(255, Math.round(128 + 127 * (elevation - SEA_LEVEL) / (1 - SEA_LEVEL))));

/** To sea, or ashore. The same party has the same ship each time, whoever leads it, until it buys another. */
export const sailOrder = (on: boolean, party: string[], boat: string | null): Order => ({
    do: 'sail', on, ...(on && { luck: hashSeed([boat ?? '', ...[...party].sort()].join(':')) % 1000000 })
});

export const chunkOrder = (cx: number, cy: number, landAt: LandAt): Order => {
    const tiles: number[] = [];
    for (let y = 0; y < CHUNK_SIZE; y++) {
        for (let x = 0; x < CHUNK_SIZE; x++) {
            const here = landAt({ x: cx * CHUNK_SIZE + x, y: cy * CHUNK_SIZE + y });
            tiles.push(
                Math.max(0, BIOMES.indexOf(here.tile.biome)),
                heightOf(here.tile.elevation),
                here.tile.river ?? 0,
                here.tile.road ?? 0,
                LAND_LEGEND.indexOf(wordOn(here))
            );
        }
    }
    return { do: 'chunk', x: cx, y: cy, tiles };
};

/**
 * The hour over the road. The calendar turns every few minutes of walking, and a sun that kept up
 * with it would spin; this one takes eight days of travel over a day of its own, and rests at dusk
 * rather than leave the party walking in the dark.
 */
export const roadHour = (dayNumber: number, dayPart: number): number => {
    const phase = ((dayNumber + dayPart) % 8) / 8;
    const swing = phase < 0.5 ? phase * 2 : 2 - phase * 2;
    return Math.round((7 + 11.5 * swing) * 4) / 4;
};

export const weatherWord = (kind: WeatherKind | string): string => {
    const word = String(kind).toLowerCase();
    if (/storm|thunder|gale/.test(word)) return 'storm';
    if (/snow|blizzard|sleet/.test(word)) return 'snow';
    if (/rain|shower/.test(word)) return 'rain';
    if (/fog|mist/.test(word)) return 'fog';
    return /overcast|cloud/.test(word) ? 'dull' : 'clear';
};
