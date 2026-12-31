/**
 * Defenders — the plan's *Defenders* and *Defensive tiles and buildings*.
 *
 * ## Stationed members fight
 *
 * While raiders are on a base's ground and the party is there (a raid under way, or raiders left
 * over), everyone stationed at the base and standing comes onto the map as a **defender**
 * (`musterDefenders`). A defender is on the party's side and fights for it, but is not in the
 * party: no place in the party's limit or its marching order, no following the leader, no going
 * through a door with it, and nobody the player moves. Each plays its own turns, with the same
 * mind a companion who fights alone uses (`Character.fightsAlone`). It is told apart by its map
 * entity's id (`DEFENDER_PREFIX`), which the turn order carries too.
 *
 * Defenders go down as anyone does, and an active party member can tend them as they would one
 * of their own. When the raid is over or the party leaves, they are figures again
 * (`disbandDefenders`), and a Healer working at the base revives the downed and tends the hurt
 * (`tendAfterRaid`).
 *
 * ## Where they stand when it starts
 *
 * - **A Watch** keeps the watchtowers.
 * - **Militia** with room to work (`Roles.staffOf`) start **ready**: at the watchtowers left, then
 *   the guard posts. Without a post, they come from wherever they are.
 * - **Everybody else**, with an **alarm bell** built, gathers round the **rally point**; without
 *   one, they come from where they are stationed.
 *
 * Whoever stands in a watchtower shoots: one with no bow is lent the tower's (`TOWER_BOW`), and
 * it goes back on the rack when the defenders disband.
 *
 * ## Militia
 *
 * A Militia member has more armour in a fight at the base (`militiaArmour`): one point, more with
 * Melee weapons and Strength. Role bonuses never pause, so it holds in any fight here.
 *
 * Pure.
 */

import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { MapGrid } from '../../game-map/utils/MapGrid';
import { isMadeForRange } from '../../items/utils/RangedWeapons';
import { Base } from '../types/Base';
import { BASE_CHUNK_SIZE, layerOf, parseKey } from './BaseTiles';
import { memberScore, staffOf } from './Roles';
import { tend } from './Departure';
import { militiaBonus } from './Specializations';

/** What a defender's map entity id begins with: how the fight tells one from a party member. */
export const DEFENDER_PREFIX = 'defender_';

/** A stationed member's entity id while they defend. */
export const defenderEntityId = (characterId: string): string => `${DEFENDER_PREFIX}${characterId}`;

/** Whether a map entity (or a turn-order entry, by its entity id) is a defender. */
export const isDefender = (entityId: string | undefined | null): boolean =>
    !!entityId && entityId.startsWith(DEFENDER_PREFIX);

/** The bow a watchtower lends whoever stands in it with none of their own: a Shortbow. */
export const TOWER_BOW = '71';

export interface Muster {
    characterId: string;
    position: Position;
    /** Where they took up their stand. */
    post: 'watchtower' | 'guard_post' | 'rally_point' | 'station';
}

/** Every whole tile of a recipe on a layer, top to bottom, left to right. */
const tilesOf = (base: Base, depth: number, recipe: string): Position[] => {
    const layer = layerOf(base, depth);
    if (!layer) return [];
    return Object.entries(layer.chunks).flatMap(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        return Object.entries(chunk.tiles ?? {}).flatMap(([at, tile]) => {
            if (tile.state !== 'built' || tile.recipe !== recipe) return [];
            const local = parseKey(at);
            return [{ x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y }];
        });
    }).sort((a, b) => a.y - b.y || a.x - b.x);
};

/** The nearest open cell to a place, searching outward, that nobody has taken. */
const nearestOpen = (grid: MapGrid, from: Position, taken: Set<string>): Position | null => {
    const key = (at: Position) => `${at.x},${at.y}`;
    const seen = new Set<string>([key(from)]);
    const queue: Position[] = [from];
    for (let searched = 0; queue.length > 0 && searched < 400; searched++) {
        const here = queue.shift()!;
        if (grid.isEnterable(here) && !taken.has(key(here))) return here;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const next = { x: here.x + dx, y: here.y + dy };
            if (seen.has(key(next)) || (!grid.isWalkable(next) && grid.cellAt(next) === null)) continue;
            seen.add(key(next));
            queue.push(next);
        }
    }
    return null;
};

/**
 * Where each stationed member who is standing takes their stand as a raid comes: see *Where they
 * stand when it starts*. Only on the surface, where they are stationed.
 */
export const musterDefenders = (options: {
    base: Base;
    depth: number;
    grid: MapGrid;
    people: Map<string, Character>;
}): Muster[] => {
    const { base, depth, grid, people } = options;
    if (depth !== 0) return [];
    const standing = (base.stationed ?? []).filter(one => (people.get(one.characterId)?.currentHealth ?? 0) > 0);
    if (standing.length === 0) return [];

    const watch = new Set(staffOf(base, 'watch', people).map(one => one.id));
    const militia = new Set(staffOf(base, 'militia', people).map(one => one.id));
    const towers = tilesOf(base, depth, 'watchtower');
    const guardPosts = tilesOf(base, depth, 'guard_post');
    const bell = tilesOf(base, depth, 'alarm_bell').length > 0;
    const rally = bell ? tilesOf(base, depth, 'rally_point')[0] : undefined;

    const taken = new Set<string>();
    const out: Muster[] = [];
    const place = (characterId: string, at: Position | null | undefined, post: Muster['post']) => {
        if (!at) return false;
        taken.add(`${at.x},${at.y}`);
        out.push({ characterId, position: at, post });
        return true;
    };
    const free = (cells: Position[]) => cells.find(at => !taken.has(`${at.x},${at.y}`) && grid.isEnterable(at));

    /* A Watch to the towers, then Militia to what towers are left and the guard posts. */
    standing.filter(one => watch.has(one.characterId)).forEach(one => {
        if (!place(one.characterId, free(towers), 'watchtower')) place(one.characterId, nearestOpen(grid, one.at, taken), 'station');
    });
    standing.filter(one => militia.has(one.characterId)).forEach(one => {
        const tower = free(towers);
        if (tower) { place(one.characterId, tower, 'watchtower'); return; }
        const post = free(guardPosts);
        if (post) { place(one.characterId, post, 'guard_post'); return; }
        place(one.characterId, nearestOpen(grid, one.at, taken), 'station');
    });
    /* Everybody else: to the rally point, if the bell is rung, or from where they are. */
    standing.filter(one => !watch.has(one.characterId) && !militia.has(one.characterId)).forEach(one => {
        if (rally) place(one.characterId, nearestOpen(grid, rally, taken), 'rally_point');
        else place(one.characterId, nearestOpen(grid, one.at, taken), 'station');
    });
    return out;
};

/** The armour a Militia member has in a fight at the base: one point, more with skill. Nought for anyone else. */
export const militiaArmour = (base: Base, characterId: string, people: Map<string, Character>): number => {
    const who = staffOf(base, 'militia', people).find(one => one.id === characterId);
    /* And one more at a Fortress (`Specializations.ts`). */
    return who ? Math.max(1, Math.round(memberScore(who, 'militia'))) + militiaBonus(base) : 0;
};

/**
 * Lend the tower's bow to whoever stands in a watchtower with nothing to shoot: the member armed,
 * and what they held before, to give back. Unchanged, and nothing to give back, for an archer.
 */
export const armForTower = (who: Character, items: Item[]): { who: Character; lent: boolean; held: string | null } => {
    const held = who.equipment?.main_hand ?? null;
    /* Their own, slung or in the hand of somebody from before it had a slot. */
    if (who.equipment?.ranged) return { who: who.drawn === 'ranged' ? who : { ...who, drawn: 'ranged' }, lent: false, held };
    if (isMadeForRange(items.find(item => item.id === held))) return { who, lent: false, held };
    return { who: { ...who, equipment: { ...who.equipment, ranged: TOWER_BOW }, drawn: 'ranged' }, lent: true, held };
};

/** The tower's bow back on its rack, and what they held before back in their hand. */
export const returnTowerBow = (who: Character, held: string | null): Character => {
    const equipment = { ...who.equipment };
    if (equipment.ranged === TOWER_BOW) {
        delete equipment.ranged;
        /* Lent in a game from before, into the hand itself: what was there has waited in the loan. */
        if (held && !equipment.main_hand && !who.inventory.items.some(one => one.itemId === held)) equipment.main_hand = held;
    } else if (equipment.main_hand === TOWER_BOW) {
        if (held) equipment.main_hand = held;
        else delete equipment.main_hand;
    } else return who;
    return { ...who, equipment, drawn: 'melee' };
};

/**
 * After a raid: a Healer working at the base revives the downed and tends the hurt, everyone
 * stationed here. The members changed, or none without a Healer.
 */
export const tendAfterRaid = (base: Base, people: Map<string, Character>): Character[] => {
    if (staffOf(base, 'healer', people).length === 0) return [];
    return tend((base.stationed ?? []).map(one => people.get(one.characterId)).filter((who): who is Character => who !== undefined));
};
