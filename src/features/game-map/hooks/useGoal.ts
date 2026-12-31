import { useMemo } from 'react';
import { useRemembered } from '../../../shared';
import { capital } from '../../../shared/utils/Words';
import { monsterRoster } from '../../character-builder/data/Roster';
import { goalFor } from '../../world/utils/DungeonGoals';
import { Room } from '../../room-editor/types/Room';
import { World } from '../../world/types/World';
import { locationById } from '../../world/utils/ChunkGeneration';
import { PROLOGUE_OBJECTIVE } from '../data/Prologue';
import { GameSession } from '../types/GameSession';
import { tileDistance } from '../utils/FastTravel';
import { Goal, GoalPlace, goalOf } from '../utils/Goal';
import { bearingFrom } from '../utils/Portals';
import { nameOfGiver } from '../../quests/types/Quest';
import { useGoalWay } from './useGoalWay';

interface GoalOptions {
    world: World | null;
    session: GameSession | null;
    templates: Map<string, Room>;
    /** There is a live world to show the way in. */
    live: boolean;
    /** Whoever else the player is being led to, in a town, and the end of that: `useTownWay`. */
    errand?: { goal: object | null; stop: () => void };
}

/** Whether the way is shown, and to which job; without one, to the first in hand. */
interface Leading { on: boolean; job: string | null }

/** Where a run begins: a map drawn by hand, with two people on it and no work (`data/StarterMaps.ts`). */
const FIRST_SQUARE = 'loc_starter_town';

const AT_FIRST: Leading = { on: true, job: null };

/**
 * The next goal of the run in front of the player, the way there in words, and the way in the world.
 *
 * With no job in hand it is the nearest town the party knows of: a new game begins beside one
 * (`findStart`), and the people there have work.
 */
export const useGoal = ({ world, session, templates, live, errand }: GoalOptions) => {
    const [leading, setLeading] = useRemembered<Leading>('adventures.goal.lead', AT_FIRST);

    const known = world?.discoveredLocationIds;
    const seed = world?.seed;
    const position = session?.worldPosition;
    const nearestTown = useMemo((): GoalPlace | null => {
        if (!known || seed === undefined || !position) return null;
        return known.map(id => locationById(seed, id))
            .filter((place): place is NonNullable<typeof place> => place?.kind === 'city')
            .sort((a, b) => tileDistance(position, a.position) - tileDistance(position, b.position))[0] ?? null;
    }, [known, seed, position]);

    const here = session?.currentLocation ?? null;
    const hereId = session?.currentLocationId ?? null;
    const quests = session?.quests;
    const goal = useMemo((): Goal | null => {
        if (!session || seed === undefined || session.ended) return null;
        const asking = (quests ?? []).find(quest => quest.status === 'offered' && quest.giver.locationId === here?.id && quest.giver.role);
        const standing = hereId === FIRST_SQUARE
            /* Nothing ticks off talking: the sentence says what comes after it, and the way leads to the gate. */
            ? { text: nearestTown ? `${PROLOGUE_OBJECTIVE} Then go to ${nearestTown.name}.` : PROLOGUE_OBJECTIVE, place: nearestTown }
            : here?.kind === 'city'
            /* Somebody who has some, by name: a village has no guildhall to be sent to, and no board. */
            ? {
                text: asking ? `${nameOfGiver(asking.giver)} has work.` : 'Nobody here has work just now. Other towns do.',
                role: asking?.giver.role ?? 'guildmaster',
                place: { id: here.id, name: here.name, position: session.worldPosition }
            }
            : hereId !== null
                ? { text: 'No job in hand. People in the towns have work.', place: nearestTown }
                : { text: nearestTown ? `Go to ${nearestTown.name}. People there have work.` : PROLOGUE_OBJECTIVE, place: nearestTown };
        const aim = here?.kind === 'dungeon' && !(session.clearedLocationIds ?? []).includes(here.id) ? goalFor(here, monsterRoster())?.title : undefined;
        const inside = here && aim ? { id: here.id, name: capital(here.name), aim } : null;
        return goalOf({ quests: quests ?? [], chosen: leading.job, placeOf: id => locationById(seed, id), standing, hereId, inside });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the rest of the session has no part in it
    }, [seed, quests, leading.job, nearestTown, hereId, here?.kind, session?.ended, session?.clearedLocationIds]);

    /** Which way a place of the world is, in words; null for the one the party is in. */
    const wayTo = (locationId: string): string | null => {
        if (seed === undefined || !session || locationId === hereId) return null;
        const place = locationById(seed, locationId);
        if (!place) return null;
        const tiles = tileDistance(session.worldPosition, place.position);
        return tiles === 0
            ? null
            : `${tiles} ${tiles === 1 ? 'tile' : 'tiles'} ${bearingFrom(session.worldPosition, place.position)}`;
    };

    useGoalWay({
        on: live && leading.on,
        goal,
        locationId: hereId,
        mapId: session?.currentMapInstanceId ?? null,
        maps: hereId === null || !session ? NO_MAPS : session.mapInstances.filter(map => map.locationId === hereId),
        templates,
        waits: Boolean(errand?.goal)
    });

    const way = goal?.place ? wayTo(goal.place.id) : null;
    const townWay = nearestTown ? wayTo(nearestTown.id) : null;
    return {
        goal,
        way,
        wayTo,
        /** The same for the Work card, in full: what now, while no job is in hand. */
        standing: nearestTown && townWay
            ? `${PROLOGUE_OBJECTIVE} ${nearestTown.name} lies ${townWay}; people there have work.`
            : PROLOGUE_OBJECTIVE,
        lead: live && goal ? {
            on: leading.on,
            questId: goal.questId,
            onSwitch: (questId: string | null, on: boolean) => {
                /* Asked for now: before whoever was looked for until now. */
                if (on) errand?.stop();
                setLeading({ on, job: questId });
            }
        } : undefined
    };
};

const NO_MAPS: GameSession['mapInstances'] = [];
