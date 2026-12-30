/**
 * What is worth finding on a layer of a base, for its full map (`components/BaseMapDialog.tsx`)
 * — the town map's list of people, for a base: everybody and everything with somewhere to be.
 *
 * Grouped as the map lists them, each with where it is, so a click marks it:
 *
 * - **Stationed here** — who was left on the surface, and their role;
 * - **Production** — the production tiles, and who works them;
 * - **Crafting stations**;
 * - **Buildings** — every area walls and doors close in, by purpose;
 * - **Ways between layers** — stairways, shafts, and the ropes up from a fall;
 * - **Dens** — those found and still held;
 * - **Hazard warnings** — tiles the party can see something wrong with;
 * - **Planned** — ghosts and tiles started, in the build queue.
 *
 * Pure.
 */

import { Position, CellType } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Base } from '../types/Base';
import { ROLES } from '../data/Roles';
import { tileRecipe } from '../data/TileRecipes';
import { DEN_TYPES } from '../data/Dens';
import { baseDenSite } from '../data/BaseMap';
import { BASE_CHUNK_SIZE, layerOf, parseKey } from './BaseTiles';
import { PURPOSES, detectBuildings } from './Buildings';
import { stationsAt } from './Stationing';
import { postsOf } from './Posts';
import { roleOf } from './Roles';
import { crewsOf, producersOf } from './Production';
import { DOWN_CELLS, UP_CELLS, layerName } from './Layers';
import { hazardHints } from './Hazards';
import { startedBuilds } from './CatchUp';

export interface Landmark {
    id: string;
    name: string;
    /** A word more about it, if there is one: a role, a crew, what a building is for. */
    detail?: string;
    at: Position;
}

export interface LandmarkGroup {
    group: string;
    items: Landmark[];
}

/** Every built tile on a layer, with where it is. */
const builtTiles = (base: Base, depth: number) => {
    const layer = layerOf(base, depth);
    if (!layer) return [];
    return Object.entries(layer.chunks).flatMap(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        return Object.entries(chunk.tiles ?? {}).flatMap(([at, tile]) => {
            if (tile.state !== 'built' || !tile.built) return [];
            const local = parseKey(at);
            const position = { x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y };
            if (tile.anchor && tile.anchor !== `${position.x},${position.y}`) return [];
            return [{ position, tile }];
        });
    });
};

/** The landmarks of one layer of a base, in the groups the map lists them in. Empty groups are left out. */
export const baseLandmarks = (base: Base, depth: number, people: Map<string, Character>, night = false): LandmarkGroup[] => {
    const groups: LandmarkGroup[] = [];
    const add = (group: string, items: Landmark[]) => {
        if (items.length > 0) groups.push({ group, items });
    };

    if (depth === 0) {
        const spots = postsOf(base, { people, night });
        add('Stationed here', stationsAt(base).flatMap(station => {
            const at = spots.get(station.characterId)?.at;
            const who = people.get(station.characterId);
            const role = roleOf(station);
            return at && who ? [{ id: `member:${who.id}`, name: who.name, detail: role ? ROLES[role].name : 'no role', at }] : [];
        }));
    }

    const crews = crewsOf(base, people);
    add('Production', producersOf(base).filter(one => one.depth === depth).map(one => {
        const crew = crews.get(one.key) ?? [];
        return {
            id: `producer:${one.key}`, name: one.def.name, at: one.position,
            detail: crew.length > 0 ? crew.map(who => who.name).join(', ') : 'nobody works it'
        };
    }));

    const built = builtTiles(base, depth);
    add('Crafting stations', built
        .filter(({ tile }) => tile.recipe && tileRecipe(tile.recipe)?.category === 'stations')
        .map(({ position, tile }) => ({
            id: `station:${position.x},${position.y}`,
            name: tileRecipe(tile.recipe!)!.materials.find(one => one.id === tile.variant)?.name ?? tileRecipe(tile.recipe!)!.name,
            at: position
        })));

    add('Buildings', detectBuildings(base, depth).map(building => {
        const purpose = base.purposes?.[building.id];
        return {
            id: `building:${building.id}`, name: purpose ? PURPOSES[purpose].name : 'A building',
            detail: `${building.interior.length} tile${building.interior.length === 1 ? '' : 's'} inside`,
            at: building.interior[0]
        };
    }));

    add('Ways between layers', built
        .filter(({ tile }) => [...DOWN_CELLS, ...UP_CELLS].includes(tile.built as CellType))
        .map(({ position, tile }) => ({
            id: `way:${position.x},${position.y}`,
            name: (DOWN_CELLS as string[]).includes(tile.built!) ? `Down to ${layerName(depth + 1)}` : `Up to ${layerName(depth - 1)}`,
            detail: tile.variant === 'fall' ? 'a hole where the floor gave way' : tile.built!.startsWith('hatch') ? 'a shaft' : 'a stairway',
            at: position
        })));

    add('Dens', Object.entries(base.dens ?? {}).flatMap(([id, den]) => {
        if (den.state !== 'held' || !id.startsWith(`${depth}:`)) return [];
        const { x: cx, y: cy } = parseKey(id.slice(id.indexOf(':') + 1));
        const site = baseDenSite(base, depth, cx, cy);
        const name = DEN_TYPES[site?.type ?? 'den'].name.replace(/_/g, ' ');
        return site ? [{ id: `den:${id}`, name: name[0].toUpperCase() + name.slice(1), detail: 'still held', at: site.centre }] : [];
    }));

    add('Hazard warnings', [...hazardHints(base, depth)].map(([key, hint]) => ({
        id: `hazard:${key}`, name: hint.split('.')[0], at: parseKey(key)
    })));

    add('Planned', startedBuilds(base).filter(job => job.depth === depth).map(job => ({
        id: `planned:${job.position.x},${job.position.y}`, name: job.choice.name,
        detail: job.progress > 0 ? `${Math.round((100 * job.progress) / job.needed)}% built` : 'a ghost',
        at: job.position
    })));

    return groups;
};
