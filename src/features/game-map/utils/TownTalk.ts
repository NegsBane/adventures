/**
 * What is true of a town at the moment somebody in it is spoken to: for what people say of
 * themselves (`Greeting.ts`) and for what they answer (`data/Answers.ts`).
 *
 * Everything is read from what the game has: the calendar and the weather, who holds the town, the
 * jobs that are posted, what stands around it on the map, what the party has done. Nothing is made
 * up here, so that whatever somebody says can be gone to.
 */

import { Position, Room } from '../../room-editor/types/Room';
import { Character, Race } from '../../character-builder/types/Character';
import { Base } from '../../bases/types/Base';
import { FACTIONS, FactionId } from '../../factions/types/Faction';
import { MapInstance, WorldLocation } from '../../world/types/World';
import { BIOMES, Biome } from '../../world/types/Biome';
import { seasonForDay } from '../../world/types/Weather';
import { bossTitle, goalFor } from '../../world/utils/DungeonGoals';
import { Quest } from '../../quests/types/Quest';
import { hasOwnVoice, voiceFor } from '../data/TownVoices';
import { tierFor } from '../data/TownSizes';
import { PlaceNear, TalkContext } from '../data/Answers';
import type { GameSession } from '../types/GameSession';
import { TOWN_DAY } from './Light';
import { tileDistance } from './FastTravel';
import { ageOf, Moment, partOfDay, temperOf } from './Greeting';
import { tradeGroupOf } from './NpcPortraits';
import { bearingFrom, describeWay } from './Portals';
import { findPlacements } from './Spawning';
import { townsfolkNames } from './Townsfolk';

/** How many days something is still talked about. */
export const TALKED_ABOUT = 14;
/** How far people know the country, in tiles. */
export const KNOWN_COUNTRY = 24;
/** The square a run begins on. */
const SQUARE = 'loc_starter_town';

/** The hour of a town's clock, 0 to 24: it begins at seven in the morning. */
export const hourInTown = (clock: number | undefined): number => (7 + ((clock ?? 0) % TOWN_DAY) / TOWN_DAY * 24) % 24;

/** What stands around a town, nearest first: the towns, and the old places with what is at the bottom of them. */
export const placesAround = (options: {
    from: Position;
    hereId: string;
    found: WorldLocation[];
    cleared: readonly string[];
    roster: Race[];
}): PlaceNear[] => options.found
    .filter(one => one.id !== options.hereId && (one.kind === 'city' || one.kind === 'dungeon'))
    .map((one): PlaceNear => {
        const goal = one.kind === 'dungeon' ? goalFor(one, options.roster) : null;
        return {
            name: one.name,
            kind: one.kind as 'city' | 'dungeon',
            tiles: tileDistance(options.from, one.position),
            bearing: bearingFrom(options.from, one.position) ?? 'right beside',
            cleared: options.cleared.includes(one.id),
            ...(goal ? { goal: { kind: goal.kind, relic: goal.relic, boss: bossTitle(goal) ?? undefined, bossKind: goal.boss?.raceName } } : {})
        };
    })
    .filter(one => one.tiles > 0)
    .sort((a, b) => a.tiles - b.tiles);

/** The kind of day it is in the town the party is in, or null outside one. */
export const momentOf = (options: {
    session: GameSession;
    weather: string;
    near: PlaceNear[];
    bases: Base[];
    holder?: string;
}): Moment | null => {
    const { session, weather, near, bases, holder } = options;
    const here = session.currentLocation;
    if (here?.kind !== 'city') return null;

    const recent = (day: number | undefined): boolean => day !== undefined && session.dayNumber - day <= TALKED_ABOUT;
    const job = (session.quests ?? [])
        .filter(quest => quest.status === 'completed' && quest.giver.locationId === here.id && quest.giver.role && recent(quest.resolvedOnDay))
        .sort((a, b) => (b.resolvedOnDay ?? 0) - (a.resolvedOnDay ?? 0))[0];
    const before = session.knownHolders?.[here.id];

    return {
        town: here.name,
        season: seasonForDay(session.dayNumber),
        weather,
        hour: partOfDay(hourInTown(session.townClock)),
        population: here.population,
        faction: holder ?? here.factionId,
        holderName: FACTIONS[(holder ?? here.factionId) as FactionId]?.name,
        traits: here.traits,
        lately: {
            cleared: near.find(one => one.cleared)?.name,
            job: job?.giver.name,
            raid: bases.find(base => recent(base.lastRaidDay))?.name,
            holder: before !== undefined && holder !== undefined && before !== holder ? holder : undefined
        }
    };
};

/** What somebody would say to this and that: everything their answers are made of. */
export const talkWith = (options: {
    session: GameSession;
    templates: Map<string, Room>;
    moment: Moment;
    near: PlaceNear[];
    biome: Biome;
    who: { name: string; title: string; role?: string; at?: Position; companion?: Character | null };
}): TalkContext => {
    const { session, templates, moment, near, biome, who } = options;
    const here = session.currentLocation!;
    const maps: MapInstance[] = session.mapInstances.filter(map => map.locationId === here.id);
    const names = townsfolkNames(maps, templates, session.seed);
    const current = session.mapInstances.find(map => map.id === session.currentMapInstanceId);
    const folk = maps.flatMap(map => findPlacements(map, templates).filter(marker => marker.placement === 'npc_location')
        .map(marker => ({
            id: marker.id, mapId: map.id, mapName: map.name, at: marker.position,
            role: typeof marker.properties?.role === 'string' ? marker.properties.role : undefined, name: names.get(marker.id) ?? ''
        })));

    /* On this map by paces, elsewhere by the name of the quarter. */
    const wayTo = (one: { mapId: string; mapName: string; at: Position }): string =>
        (one.mapId === current?.id && who.at ? describeWay(who.at, one.at) : one.mapName.replace(`${here.name}, `, 'in '));
    const ownRole = who.role;
    const holderOf = (quest: Quest) => folk.find(one => one.role === quest.giver.role && one.name === quest.giver.name)
        ?? folk.find(one => one.role === quest.giver.role);

    const from = who.at;
    const far = (one: { mapId: string; at: Position }): number =>
        (one.mapId === current?.id && from ? Math.max(Math.abs(one.at.x - from.x), Math.abs(one.at.y - from.y)) : Infinity);

    return {
        who: {
            name: who.name, title: who.title, role: ownRole, group: tradeGroupOf(ownRole), temper: temperOf(who.name), age: ageOf(who.name, ownRole),
            ...(who.companion ? {
                companion: { race: who.companion.race.name, className: who.companion.characterClass.name, profession: who.companion.profession.name }
            } : {})
        },
        moment,
        sizeName: here.population ? tierFor(here.population).name : undefined,
        square: here.id === SQUARE,
        plenty: BIOMES[biome]?.resources.slice(0, 2) ?? [],
        scarce: BIOMES[biome]?.scarcities.slice(0, 2) ?? [],
        near,
        jobs: (session.quests ?? [])
            .filter(quest => quest.status === 'offered' && quest.giver.locationId === here.id && quest.giver.role)
            .flatMap(quest => {
                const giver = holderOf(quest);
                return giver ? [{
                    title: quest.title, name: giver.name, trade: voiceFor(giver.role).title, way: wayTo(giver),
                    mine: giver.name === who.name
                }] : [];
            }),
        /* The nearest of each first: that is the one worth walking to. */
        trades: folk.filter(one => hasOwnVoice(one.role) && one.name !== who.name).sort((a, b) => (far(a) === far(b) ? 0 : far(a) - far(b)))
            .map(one => ({ trade: voiceFor(one.role).title, name: one.name, way: wayTo(one), role: one.role as string }))
    };
};
