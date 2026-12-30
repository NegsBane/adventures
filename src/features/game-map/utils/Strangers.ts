/**
 * Who somebody in the street really is: their name and title, and whether there is a companion in them.
 *
 * About one in twenty-five would come with the party. Until 2026-12-30 they looked like every other
 * townsperson, and who they were was drawn at the moment they joined: Finn, a bearded man in green,
 * became a blue fenhorn with horns. Now the companion is drawn first, from the same marker, and
 * whoever shows a person shows that one: on the stage, on the flat map, in the portrait, in the
 * town's list. Who joins is who was seen.
 *
 * They are passing through rather than living here, and are called that. It is no mark on the map
 * and no list of who may join: a player who looks at people finds them.
 */

import { Character } from '../../character-builder/types/Character';
import { MapInstance } from '../../world/types/World';
import { createRng } from '../../../shared/utils/Rng';
import { serviceFor } from '../../trade/utils/Services';
import { templatesForRole } from '../../quests/data/Templates';
import { sexOfName } from '../data/Names';
import { describeNpc, RECRUIT_CHANCE, TownNpc, WILDERNESS_RECRUIT_CHANCE } from '../data/TownNpcs';
import { createCompanion, hasDeparted, PlacementMarker } from './Spawning';

/** What somebody who would come along is called, before they are asked. */
export const STRANGER = 'a traveler passing through';

export interface StreetPerson extends TownNpc {
    role?: string;
    /** Who they would be in the party. Never the same object twice for somebody who is asked: see `fresh`. */
    companion: Character | null;
}

const roleOf = (marker: PlacementMarker): string | undefined =>
    (typeof marker.properties?.role === 'string' ? marker.properties.role : undefined);

/**
 * Whether a trade keeps somebody where they are: a service that has to be there tomorrow, or jobs
 * that are handed back to them.
 */
export const isBound = (role: string | undefined): boolean =>
    serviceFor(role) !== null || (role !== undefined && templatesForRole(role).length > 0);

/** The looks of a companion do not change with their level, so what is only looked at is made once. */
const seen = new Map<string, Character>();
const SEEN = 400;

export const personAt = (options: {
    seed: number;
    map: MapInstance;
    marker: PlacementMarker;
    /** The name the settlement has given them (`Townsfolk.ts`). */
    name?: string;
    turn?: number;
    /** To be asked along, at this level: somebody new each time, for the party to keep. */
    fresh?: { level: number };
}): StreetPerson => {
    const { seed, map, marker, name, turn, fresh } = options;
    const role = roleOf(marker);
    const rng = createRng(seed).derive(`marker:${marker.id}`);
    const npc = describeNpc(rng, {
        role, name, turn,
        recruitChance: map.locationId.startsWith('loc_city') ? RECRUIT_CHANCE : WILDERNESS_RECRUIT_CHANCE
    });
    if (!npc.recruitable || isBound(role) || hasDeparted(map, marker.id)) return { ...npc, role, recruitable: false, companion: null };

    const key = `${seed}|${marker.id}|${npc.name}`;
    let companion = fresh ? undefined : seen.get(key);
    if (!companion) {
        companion = createCompanion(rng, fresh?.level ?? 1);
        companion.name = npc.name;
        companion.sex = sexOfName(npc.name);
        if (!fresh) {
            if (seen.size >= SEEN) seen.clear();
            seen.set(key, companion);
        }
    }
    return { ...npc, title: role ? npc.title : STRANGER, role, companion };
};
