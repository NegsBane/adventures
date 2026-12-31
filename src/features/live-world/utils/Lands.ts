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
import { DIRECTIONS } from '../../world/utils/Rivers';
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
export const LAND_LEGEND = ['', 'site_city', 'site_dungeon', 'site_poi', 'site_base', 'node_ore', 'node_herbs', 'node_wood', 'grain_field', 'coop',
    'node_mushrooms', 'node_berries', 'node_game', 'node_fish', 'node_pool', 'beehives'];

/** What is gathered by hand, where it does not grow like herbs do. A game trail stood there as a box of lavender. */
const GATHERED: Record<string, string> = {
    mushroom_ring: 'node_mushrooms', berry_thicket: 'node_berries', wild_vines: 'node_berries', game_trail: 'node_game',
    fishing_spot: 'node_fish', oasis: 'node_pool', tar_seep: 'node_pool'
};

const siteOf = (location: WorldLocation): string => (LAND_LEGEND.includes(`site_${location.kind}`) ? `site_${location.kind}` : 'site_poi');

const nodeWord = (node: ResourceNode): string => {
    switch (node.kind.skill) {
        case 'mining': return 'node_ore';
        case 'woodcutting': return 'node_wood';
        case 'farming': return node.kind.id === 'beehive' ? 'beehives' : /grain|garden/.test(node.kind.id) ? 'grain_field' : 'coop';
        default: return GATHERED[node.kind.id] ?? (/tree|deadfall|timber/.test(node.kind.id) ? 'node_wood' : 'node_herbs');
    }
};

export const wordOn = ({ location, node }: LandTile): string => (location ? siteOf(location) : node ? nodeWord(node) : '');

/** How high a tile stands, in the engine's bytes: 128 is the sea. */
export const heightOf = (elevation: number): number => (elevation < SEA_LEVEL
    ? Math.max(0, Math.round(128 * elevation / SEA_LEVEL))
    : Math.min(255, Math.round(128 + 127 * (elevation - SEA_LEVEL) / (1 - SEA_LEVEL))));

/**
 * To sea, or ashore. The same party has the same ship each time, whoever leads it and whoever joins, until it buys another.
 * `ship` is the conveyance itself, so that a fishing boat looks and sails like one.
 */
export const sailOrder = (on: boolean, partyId: string, boat: string | null): Order => ({
    do: 'sail', on, ...(on && { luck: hashSeed(`${boat ?? ''}:${partyId}`) % 1000000, ...(boat && { ship: boat }) })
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

/** So many days on the calendar are one day of the sun over the road. */
export const ROAD_DAY = 8;

/**
 * The hours of a road day, and how far through it each of them is. The sun is up for nine tenths of
 * it; dusk, night and dawn go by in the rest, five or six tiles, so that nobody walks long in the dark.
 */
const ROAD_HOURS: Array<[share: number, hour: number]> = [[0, 6.25], [0.05, 7.25], [0.84, 17.25], [0.9, 18], [0.965, 28], [1, 30.25]];

/**
 * The hour over the road. The calendar turns every few minutes of walking, and a sun that kept up
 * with it would spin; this one takes eight days of travel over a day of its own. It only ever goes
 * forward: it used to turn back at noon, to have no night at all, and people saw it.
 *
 * `turn` is where in its day the road was when the party came onto it, in days of the calendar: it
 * comes out of a town at the hour that the town had (`turnFor`).
 */
export const roadHour = (dayNumber: number, dayPart: number, turn = 0): number => {
    const days = dayNumber + dayPart + turn;
    const share = (days / ROAD_DAY) - Math.floor(days / ROAD_DAY);
    const next = ROAD_HOURS.findIndex(([at]) => at > share);
    const [from, hour] = ROAD_HOURS[next - 1];
    const [to, later] = ROAD_HOURS[next];
    return (Math.round((hour + (later - hour) * (share - from) / (to - from)) * 4) / 4) % 24;
};

/** What to turn the road's day by, for it to be this hour there now. */
export const turnFor = (hour: number, dayNumber: number, dayPart: number): number => {
    const first = ROAD_HOURS[0][1];
    const wanted = hour < first ? hour + 24 : hour;
    const next = Math.max(1, ROAD_HOURS.findIndex(([, later]) => later >= wanted));
    const [from, early] = ROAD_HOURS[next - 1];
    const [to, late] = ROAD_HOURS[next];
    const share = from + (to - from) * (wanted - early) / (late - early);
    const now = (dayNumber + dayPart) / ROAD_DAY;
    return ((share - (now - Math.floor(now)) + 1) % 1) * ROAD_DAY;
};

/** The way somebody looks who looks along `dx`, `dy`: the stage's own angles, 0 up the map and growing to the left. */
export const lookAlong = (dx: number, dy: number): number => Math.atan2(-dx, -dy);

/**
 * Where the leader looks on coming out into the country: away from the gate they came through, along
 * its road. What stands on a tile turns its front to the last of the ways its road runs in, or to the
 * south where there is none (the engine's `Land::stand`), and the party is put down before it. On open
 * ground, after a camp or a fight, they look the way they were going.
 */
export const lookOnArrival = ({ tile, location }: LandTile, heading: number | null): number | undefined => {
    if (!location) return heading ?? undefined;
    let way: readonly [number, number] = [0, 1];
    DIRECTIONS.forEach(({ dx, dy, bit }) => { if ((tile.road ?? 0) & bit) way = [dx, dy]; });
    return lookAlong(way[0], way[1]);
};

export const weatherWord = (kind: WeatherKind | string): string => {
    const word = String(kind).toLowerCase();
    if (/storm|thunder|gale/.test(word)) return 'storm';
    if (/snow|blizzard|sleet/.test(word)) return 'snow';
    if (/rain|shower/.test(word)) return 'rain';
    if (/fog|mist/.test(word)) return 'fog';
    return /overcast|cloud/.test(word) ? 'dull' : 'clear';
};
