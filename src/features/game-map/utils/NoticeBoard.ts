/**
 * What a town's notice board says.
 *
 * The board was scenery — the `sign` cell, not walkable, no interaction — while the crier
 * standing beside it said *"If it happened, it is on the board by evening. If it is on the
 * board, it happened."* So it reads, and it reads two things a player walking into a strange
 * town most needs and could not otherwise get:
 *
 * - **What work is posted, who asks for it, and where it leads.**
 * - **Who is in town, and which way.** A board is where a town says what it has.
 *
 * It was written into the log at first, seventeen people in one line. It has a window now
 * (`components/NoticeBoardDialog.tsx`), where a click on somebody leads the way to them.
 *
 * Pure, so it can be read without a map on screen.
 */

import { Position, Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { Quest } from '../../quests/types/Quest';
import { hasOwnVoice, voiceFor } from '../data/TownVoices';
import { describeWay } from './Portals';
import { findPlacements, hasDeparted } from './Spawning';
import { townsfolkNames } from './Townsfolk';

/** Somebody a board names: where they are, in cells of their own map. */
export interface BoardPerson {
    id: string;
    name: string;
    /** How the town calls them — *the butcher*. */
    title: string;
    role: string;
    mapId: string;
    at: Position;
    /** *8 paces north*, or *in the North Quarter*. */
    way: string;
    /** How far, on this map; more than anything on it, elsewhere. */
    paces: number;
}

export interface BoardJob {
    quest: Quest;
    /** Who asks for it, if they are in the town. */
    giver?: BoardPerson;
    /** The first thing it asks for, in words. */
    first: string;
    /** The place in the world it leads to, if it names one that is not this town. */
    place?: { id: string; name: string };
}

export interface NoticeBoard {
    jobs: BoardJob[];
    /** The trades of the town: nearest first, and of two alike the nearer one. */
    people: BoardPerson[];
}

const ELSEWHERE = 10_000;

export const readNoticeBoard = (options: {
    board: Position;
    /** The map the board stands on. */
    mapId: string;
    /** Every map of the town. */
    maps: MapInstance[];
    templates: Map<string, Room>;
    seed: number;
    townName: string;
    locationId: string;
    offers: Quest[];
}): NoticeBoard => {
    const { board, mapId, maps, templates, seed, townName, locationId, offers } = options;
    const names = townsfolkNames(maps, templates, seed);

    const traders = maps.flatMap((map): BoardPerson[] => findPlacements(map, templates).flatMap(marker => {
        const role = marker.properties?.role;
        if (marker.placement !== 'npc_location' || typeof role !== 'string' || !hasOwnVoice(role) || hasDeparted(map, marker.id)) return [];
        const here = map.id === mapId;
        return [{
            id: marker.id, name: names.get(marker.id) ?? '', title: voiceFor(role).title, role, mapId: map.id, at: marker.position,
            way: here ? describeWay(board, marker.position) : `in ${map.name.replace(`${townName}, `, '').replace(townName, 'the middle of town')}`,
            paces: here ? Math.max(Math.abs(marker.position.x - board.x), Math.abs(marker.position.y - board.y)) : ELSEWHERE
        }];
    })).sort((a, b) => a.paces - b.paces || (a.id < b.id ? -1 : 1));

    const jobs = offers
        .filter(quest => quest.status === 'offered' && quest.giver.locationId === locationId && !quest.fromCompanionId)
        .map((quest): BoardJob => {
            const step = quest.steps.find(one => one.locationId && one.locationId !== locationId);
            return {
                quest,
                giver: traders.find(one => one.role === quest.giver.role && one.name === quest.giver.name)
                    ?? traders.find(one => one.role === quest.giver.role),
                first: quest.steps[0]?.description ?? '',
                ...(step?.locationId ? { place: { id: step.locationId, name: step.locationName ?? 'another place' } } : {})
            };
        });

    const byTrade = new Map<string, BoardPerson>();
    traders.forEach(person => { if (!byTrade.has(person.role)) byTrade.set(person.role, person); });
    return { jobs, people: [...byTrade.values()] };
};
