/**
 * Every townsperson's name in a settlement, no two the same.
 *
 * A person is named from their marker alone (`describeNpc`, seeded on the run and the marker),
 * which is what keeps them the same person on every visit. But a draw that knows nothing of the
 * others can repeat, and a large town is a great many draws: a City holds about six hundred
 * people and a Major City about thirteen hundred. The generator was widened on 2026-10-10 so a
 * repeat is rare (`Names.ts`), and at thirteen hundred people *rare* still happens; no pool of
 * hand-shaped names is large enough for it never to.
 *
 * So the names are settled for the whole place at once, in a fixed order — by marker id, which
 * every caller agrees on — and anybody whose draw would repeat a name already given draws again
 * from a stream of their own. Nearly everybody keeps the name their marker always gave them; the
 * rare second Gest becomes somebody else, and does so the same way every time.
 *
 * Asked for the whole settlement's maps, every quarter: a name is unique across the town, not
 * only across the street the party is standing in.
 */

import { Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { createRng } from '../../../shared/utils/Rng';
import { describeNpc } from '../data/TownNpcs';
import { findPlacements, hasDeparted } from './Spawning';
import { Quest } from '../../quests/types/Quest';
import { nameGivers } from '../../quests/utils/QuestProgress';

/** How many times a repeated name is drawn again before it is let stand. Never reached in practice. */
const REDRAWS = 24;

/* A few settlements' worth, so a render does not rename a city. Keyed on what decides the names. */
const remembered = new Map<string, Map<string, string>>();
const REMEMBERED = 6;

const roleOf = (properties: Record<string, unknown> | undefined): string | undefined =>
    typeof properties?.role === 'string' ? properties.role : undefined;

/**
 * Each townsperson's name, by marker id, across every map given.
 *
 * @param maps every map of one settlement (or one dungeon).
 * @param seed the run's seed, which every name is drawn from.
 */
export const townsfolkNames = (
    maps: MapInstance[],
    templates: Map<string, Room>,
    seed: number
): Map<string, string> => {
    const key = `${seed}|${maps
        .map(map => `${map.id}:${map.rooms.map(room => room.roomTemplateId).join('+')}:${
            map.rooms.every(room => templates.has(room.roomTemplateId)) ? 1 : 0}`)
        .sort()
        .join(',')}`;
    const known = remembered.get(key);
    if (known) return known;

    const stream = createRng(seed);
    const markers = maps
        .flatMap(map => findPlacements(map, templates))
        .filter(marker => marker.placement === 'npc_location')
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    const taken = new Set<string>();
    const names = new Map<string, string>();

    markers.forEach(marker => {
        const role = roleOf(marker.properties);
        let name = describeNpc(stream.derive(`marker:${marker.id}`), { role }).name;

        for (let again = 1; taken.has(name) && again <= REDRAWS; again++) {
            name = describeNpc(stream.derive(`marker:${marker.id}:again:${again}`), { role }).name;
        }

        taken.add(name);
        names.set(marker.id, name);
    });

    remembered.set(key, names);
    if (remembered.size > REMEMBERED) {
        const oldest = remembered.keys().next().value;
        if (oldest !== undefined) remembered.delete(oldest);
    }

    return names;
};

/** Who has each trade in a settlement, by name, in a fixed order. Nobody who has gone off with the party. */
export const tradesHeld = (
    maps: MapInstance[],
    templates: Map<string, Room>,
    seed: number
): Map<string, string[]> => {
    const names = townsfolkNames(maps, templates, seed);
    const held = new Map<string, string[]>();
    maps.flatMap(map => findPlacements(map, templates)
        .filter(marker => marker.placement === 'npc_location' && !hasDeparted(map, marker.id)))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .forEach(marker => {
            const role = roleOf(marker.properties);
            const name = names.get(marker.id);
            if (role && name) held.set(role, [...(held.get(role) ?? []), name]);
        });
    return held;
};

/**
 * Every job, given by somebody who is really there.
 *
 * A job kept the name it was drawn with until the party next came to its town, and the board that
 * is topped up on loading put the drawn names back: "Report back to Brannoc" in a town without a
 * Brannoc. This goes over the jobs of every settlement whose maps the run has. The same list comes
 * back when every name is right already.
 */
export const settleGivers = (
    quests: Quest[],
    maps: MapInstance[],
    templates: Map<string, Room>,
    seed: number
): Quest[] => [...new Set(quests.filter(quest => quest.giver.role).map(quest => quest.giver.locationId))]
    .reduce((named, locationId) => {
        const here = maps.filter(map => map.locationId === locationId);
        if (here.length === 0) return named;
        const held = tradesHeld(here, templates, seed);
        return nameGivers(named, locationId, role => held.get(role)?.[0], (role, name) => held.get(role)?.includes(name) ?? false);
    }, quests);
