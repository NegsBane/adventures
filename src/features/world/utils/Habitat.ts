/**
 * Which creatures need water around them, and where there is some.
 *
 * A Piranha Shoal set upon the party in a snowy forest: it is a swarm, and the tables hand every
 * swarm to every wood. So what a creature can do in water is asked wherever one is drawn. It is
 * read off its abilities, which the roster has always carried (`races.json`), so a creature that
 * somebody adds is placed by what it is and not by a list of names.
 */

import { Race } from '../../character-builder/types/Character';
import { Room } from '../../room-editor/types/Room';
import { MapInstance } from '../types/World';
import { Biome } from '../types/Biome';

/**
 * - `lives`: it never leaves the water. A shark, a shoal, a kraken.
 * - `near`: it comes ashore, and goes back. A merrow, a crocodile, a leech.
 * - `none`: it needs none.
 */
export type WaterNeed = 'lives' | 'near' | 'none';

/**
 * These can swim and are at home on land all the same: the fire snake of the plains, and the
 * salt sea herself, who has risen to take the land back.
 */
const SWIMS_AND_WALKS = new Set(['boitata', 'tiamat']);

export const waterNeedOf = (race: Pick<Race, 'id' | 'category' | 'specialAbilities'>): WaterNeed => {
    const can = race.specialAbilities ?? [];
    if (can.some(one => /^amphibious$/i.test(one))) return 'near';
    if (race.category === 'Aquatic') return 'lives';
    return can.some(one => /^(swim|aquatic)$/i.test(one)) && !SWIMS_AND_WALKS.has(race.id) ? 'lives' : 'none';
};

/** Whether it can be met where there is no water at all: on a road, in a wood, on a dry floor. */
export const livesOnLand = (race: Pick<Race, 'id' | 'category' | 'specialAbilities'>): boolean => waterNeedOf(race) === 'none';

/** Country where water is never far: what comes ashore is met there, and nowhere else. */
const WET: ReadonlySet<Biome> = new Set([Biome.Ocean, Biome.Coast, Biome.Swamp]);

/** Whether a creature can be met in a kind of country. At sea the deck has water on every side, and anything may come over the rail. */
export const belongsIn = (race: Pick<Race, 'id' | 'category' | 'specialAbilities'>, biome: Biome): boolean => {
    const need = waterNeedOf(race);
    return need === 'none' || biome === Biome.Ocean || (need === 'near' && WET.has(biome));
};

/** Whether there is any water on a map: a flooded floor, a pool, a river through a base. */
export const hasWater = (map: Pick<MapInstance, 'rooms'>, templates: Map<string, Room>): boolean =>
    map.rooms.some(room => templates.get(room.roomTemplateId)?.cells.some(row => row.some(cell => cell.type === 'water')) === true);

/** Of these, whoever can be on a map with or without water. What never leaves the water stands on no floor. */
export const fitFor = (races: Race[], wet: boolean): Race[] =>
    races.filter(race => waterNeedOf(race) === 'none' || (wet && waterNeedOf(race) === 'near'));
