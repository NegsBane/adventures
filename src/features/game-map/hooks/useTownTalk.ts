import { useCallback, useMemo } from 'react';
import { Position, Room } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Base } from '../../bases/types/Base';
import { monsterRoster } from '../../character-builder/data/Roster';
import { TalkContext } from '../data/Answers';
import { Biome } from '../../world/types/Biome';
import { ViewportBounds } from '../../world/utils/ChunkManager';
import { WorldLocation } from '../../world/types/World';
import { GameSession } from '../types/GameSession';
import { Moment } from '../utils/Greeting';
import { KNOWN_COUNTRY, momentOf, placesAround, talkWith } from '../utils/TownTalk';
import { tradesHeld } from '../utils/Townsfolk';

/** Whoever is spoken to: what their answers have to know of them. */
interface SpokenTo {
    name: string;
    title: string;
    role?: string;
    at?: Position;
    recruit?: { character?: Character };
}

/**
 * What people in the town the party is in talk about today, and what they answer (`utils/TownTalk.ts`).
 *
 * The country around the town is looked over once for each town; the rest is read when somebody is
 * spoken to.
 */
export const useTownTalk = (options: {
    session: GameSession | null;
    templates: Map<string, Room>;
    bases: Base[];
    weather: string;
    biome: Biome;
    locationsInBounds: (bounds: ViewportBounds) => WorldLocation[];
}): {
    moment: Moment | null;
    talk: (conversation: SpokenTo) => TalkContext | null;
    /** Whether somebody of this name has a trade here: the one who gave a job may have gone off with the party. */
    isHere: (name: string) => boolean;
} => {
    const { session, templates, bases, weather, biome, locationsInBounds } = options;
    const here = session?.currentLocation?.kind === 'city' ? session.currentLocation : null;
    const hereId = here?.id;
    const cleared = session?.clearedLocationIds;

    const near = useMemo(() => {
        const from = here?.position;
        if (!here || !from) return [];
        /*
         * Further out where there is nothing: on an island, what people know of is over the water. And where every old
         * place nearby has been emptied, to the next one that has not, or a party that has done all there is hears of
         * nothing but its own deeds.
         */
        let known: ReturnType<typeof placesAround> = [];
        for (const reach of [KNOWN_COUNTRY, KNOWN_COUNTRY * 2, KNOWN_COUNTRY * 4]) {
            const places = placesAround({
                from, hereId: here.id, cleared: cleared ?? [], roster: monsterRoster(),
                found: locationsInBounds({
                    minX: from.x - reach, maxX: from.x + reach, minY: from.y - reach, maxY: from.y + reach
                })
            });
            const next = places.find(one => one.kind === 'dungeon' && !one.cleared);
            if (known.length === 0) known = places.slice(0, reach === KNOWN_COUNTRY ? undefined : 2);
            if (next) return known.includes(next) || known.some(one => one.name === next.name) ? known : [...known, next];
        }
        return known;
        // eslint-disable-next-line react-hooks/exhaustive-deps -- a town does not move
    }, [hereId, cleared, locationsInBounds]);

    const moment = useMemo(
        () => (session ? momentOf({ session, weather, near, bases, holder: session.currentLocation?.factionId }) : null),
        [session, weather, near, bases]
    );

    const maps = session?.mapInstances;
    const seed = session?.seed ?? 0;
    const isHere = useCallback((name: string): boolean => (hereId && maps
        ? [...tradesHeld(maps.filter(map => map.locationId === hereId), templates, seed).values()].some(names => names.includes(name)) : false),
    [hereId, maps, templates, seed]);

    const talk = useCallback((conversation: SpokenTo): TalkContext | null => (session && moment ? talkWith({
        session, templates, moment, near, biome,
        who: {
            name: conversation.name, title: conversation.title, role: conversation.role, at: conversation.at,
            companion: conversation.recruit?.character ?? null
        }
    }) : null), [session, templates, moment, near, biome]);

    return { moment, talk, isHere };
};
