/**
 * Roles: what a stationed member does at their base — the plan's *Roles*.
 *
 * ## The rules
 *
 * - **One role each.** A role is kept on the member's station (`BaseStation.role`).
 * - **Slots.** A role that works in a building (a Quartermaster in a storehouse) has a slot for
 *   every one of those buildings, and one more for every `ROLE_SLOT_TILES` tiles inside past the
 *   first. A Builder works anywhere and has no limit. A building that loses its purpose loses its
 *   slots, and the members in it go idle until it is back.
 * - **Strength.** Each member brings `1 + skill / 10 + attribute / 10`: the role's skill and
 *   attribute (`data/Roles.ts`), so the same character is a better cook or a better healer by
 *   their build.
 * - **Stacking.** Several in one role add up with diminishing returns: the best counts in full,
 *   the next `STACK_FALLOFF` of theirs, the next that again.
 * - **Always on.** Every bonus is worked out from the base's record and the members' sheets, never
 *   from where the party is, so it holds whether the party is there or not, in a raid, and while
 *   work is paused.
 *
 * ## What each does
 *
 * - **Builder:** finishes tiles the party started, a day at a time (`CatchUp.ts`).
 * - **Quartermaster:** the storehouses hold `QUARTERMASTER_SHARE` more for each point of strength
 *   (`Goods.storesOf`).
 * - **Healer:** tends everyone stationed here (`CatchUp.ts`), and the party leaves whole
 *   (`Departure.ts`).
 * - **Cook:** the party leaves fed from the store's food (`Departure.ts`).
 *
 * Pure.
 */

import { capital, withArticle } from '../../../shared/utils/Words';
import { Character } from '../../character-builder/types/Character';
import { Base, BaseStation } from '../types/Base';
import { ROLES, RoleId, isRoleId } from '../data/Roles';
import { Building, PURPOSES, barracksSlots, detectPens, servingBuildings } from './Buildings';
import { PRODUCERS, isProducerId, ProducerId } from '../data/Producers';
import { layersOf, storedTile } from './BaseTiles';
import { decorDef } from '../data/Decor';
import { levelRoleRefusal, levelSlots } from './Prestige';
import { moraleFactor, stoppedByMorale } from './Morale';

/** Tiles inside a role's building for each slot past its first. */
export const ROLE_SLOT_TILES = 12;

/** How much each member after the best in a role counts for, of the one before. */
export const STACK_FALLOFF = 0.6;

/** Levels of skill, and points of the attribute, for each point of a member's strength in a role. */
export const SKILL_STEP = 10;

/** The storehouses hold this much more, of what they hold, for each point of Quartermaster strength. */
export const QUARTERMASTER_SHARE = 0.25;

/** How many of a role one building has room for. */
export const buildingSlots = (building: Building): number =>
    1 + Math.floor(Math.max(0, building.interior.length - 1) / ROLE_SLOT_TILES);

/** Shares of yield more on the party's own mining clears, with a Mining team working. */
export const MINING_TEAM_SHARES = 1;

/** Workers at each production tile (`Producers.ts`). */
export const PRODUCER_SLOTS = 2;

/** How many of each production tile the base has built, every layer. */
export const producerCounts = (base: Base): Map<ProducerId, number> => {
    const counts = new Map<ProducerId, number>();
    layersOf(base).forEach(layer => Object.values(layer.chunks).forEach(chunk =>
        Object.values(chunk.tiles ?? {}).forEach(tile => {
            if (tile.state === 'built' && isProducerId(tile.recipe)) counts.set(tile.recipe, (counts.get(tile.recipe) ?? 0) + 1);
        })));
    return counts;
};

/** How many whole posts of each kind (`RoleDef.posts`) the base has built, every layer. */
export const postCounts = (base: Base): Map<string, number> => {
    const counts = new Map<string, number>();
    layersOf(base).forEach(layer => Object.values(layer.chunks).forEach(chunk =>
        Object.values(chunk.tiles ?? {}).forEach(tile => {
            if (tile.state === 'built' && tile.recipe) counts.set(tile.recipe, (counts.get(tile.recipe) ?? 0) + 1);
        })));
    return counts;
};

/**
 * How many of a role the base has room for: every building or production tile it works at, a
 * slot at each of its posts, or no limit. A barracks has room by its own rule
 * (`Buildings.barracksSlots`).
 */
export const roleSlots = (base: Base, role: RoleId): number => {
    const posts = ROLES[role].posts;
    if (posts) {
        const counts = postCounts(base);
        /* A Holdfast has a place more at every post and building (`Prestige.levelSlots`). */
        const more = levelSlots(base);
        const atPosts = posts.reduce((sum, id) => sum + (counts.get(id) ?? 0), 0) * ((ROLES[role].postSlots ?? 1) + more);
        const building = ROLES[role].building;
        const inBuildings = building ? servingBuildings(base).filter(one => one.purpose === building)
            .reduce((sum, one) => sum + (building === 'barracks' ? barracksSlots(one.building) : buildingSlots(one.building)) + more, 0) : 0;
        return atPosts + inBuildings;
    }
    const producers = ROLES[role].producers;
    if (producers) {
        const counts = producerCounts(base);
        /* And a Farmhand's at each coop and pen, for the animals (`Animals.ts`). */
        const homes = role === 'farmhand' ? animalHomes(base) : 0;
        return (producers.reduce((sum, id) => sum + (counts.get(id) ?? 0), 0) + homes) * (PRODUCER_SLOTS + levelSlots(base));
    }
    const building = ROLES[role].building;
    if (building === null) return Infinity;
    return servingBuildings(base).filter(one => one.purpose === building)
        .reduce((sum, one) => sum + buildingSlots(one.building) + levelSlots(base), 0);
};

/** Coops and pens at a base: each a place for Farmhands. */
const animalHomes = (base: Base): number => {
    let coops = 0;
    layersOf(base).filter(layer => layer.depth === 0).forEach(layer => Object.values(layer.chunks).forEach(chunk =>
        Object.values(chunk.tiles ?? {}).forEach(tile => { if (tile.state === 'built' && tile.recipe === 'coop') coops += 1; })));
    return coops + detectPens(base, 0).length;
};

/** A member's role at the base, if they have one. */
export const roleOf = (station: BaseStation): RoleId | null => (isRoleId(station.role) ? station.role : null);

/** The members in a role, in the order they were left here. */
export const inRole = (base: Base, role: RoleId): BaseStation[] =>
    (base.stationed ?? []).filter(one => roleOf(one) === role);

/**
 * The members working in a role: those in it, as many as there is room for, first left first,
 * and standing. Anyone past the room, or down, is idle.
 */
export const staffOf = (base: Base, role: RoleId, people: Map<string, Character>): Character[] =>
    inRole(base, role)
        /* Not those whose morale has them stopped (`Morale.ts`). */
        /* Not those whose morale has them stopped (Morale.ts): but the Healers, who tend whatever their spirits. */
        .filter(one => role === 'healer' || !stoppedByMorale(one))
        .slice(0, roleSlots(base, role))
        .map(one => people.get(one.characterId))
        .filter((who): who is Character => who !== undefined && who.currentHealth > 0);

/** What one member brings to a role. A Builder's skill is the tile's, so it is passed in. */
export const memberScore = (who: Character, role: RoleId, skill?: string): number => {
    const def = ROLES[role];
    const level = (skill ?? def.skill) ? who.skills?.[(skill ?? def.skill)!]?.level ?? 0 : 0;
    return 1 + level / SKILL_STEP + (who.attributes?.[def.attribute] ?? 0) / SKILL_STEP;
};

/** Several scores together, best first, each after the first counting less. */
export const stacked = (scores: number[]): number =>
    [...scores].sort((a, b) => b - a).reduce((sum, score, index) => sum + score * STACK_FALLOFF ** index, 0);

/** How strong a role is at the base: 0 with nobody working in it. */
export const roleStrength = (base: Base, role: RoleId, people: Map<string, Character>): number =>
    stacked(staffOf(base, role, people).map(who => memberScore(who, role) * moraleFactor(moraleAt(base, who.id)))) * (1 + decorBonusFor(base, role));

/**
 * What role-linked decor in the buildings a role works adds to its strength (`data/Decor.ts`): a
 * weapon rack in the barracks, a spice shelf in the kitchen, a guild sign in the smithy, a
 * bookshelf in the storehouse. Each piece once.
 */
export const decorBonusFor = (base: Base, role: RoleId): number => {
    const building = ROLES[role].building;
    if (!building) return 0;
    const layer = layersOf(base).find(one => one.depth === 0);
    if (!layer) return 0;
    let bonus = 0;
    servingBuildings(base).filter(one => one.purpose === building).forEach(one => one.building.interior.forEach(at => {
        const tile = storedTile(layer, at);
        const def = tile?.state === 'built' ? decorDef(tile.recipe) : undefined;
        if (def?.role?.id === role) bonus += def.role.bonus;
    }));
    return bonus;
};

/** A member's morale at a base, if they are stationed there. */
export const moraleAt = (base: Base, characterId: string): number | undefined =>
    (base.stationed ?? []).find(one => one.characterId === characterId)?.morale;

/** Why a stationed member cannot take a role here, or `null` if they can. */
export const roleRefusal = (options: { base: Base; characterId: string; role: RoleId; name: string }): string | null => {
    const { base, characterId, role, name } = options;
    const station = (base.stationed ?? []).find(one => one.characterId === characterId);
    if (!station) return `${name} is not stationed here.`;
    if (roleOf(station) === role) return null;
    const def = ROLES[role];
    /* A Camp has Builders and Militia; every other role wants an Outpost (`Prestige.ts`). */
    const level = levelRoleRefusal(base, role, def.name);
    if (level) return level;
    const slots = roleSlots(base, role);
    if (def.producers) {
        const at = def.producers.map(id => PRODUCERS[id].name.toLowerCase());
        const said = at.length === 1 ? `${withArticle(at[0])}` : `${withArticle(at.slice(0, -1).join(', a '))} or ${withArticle(at[at.length - 1])}`;
        if (slots === 0) return `${capital(withArticle(def.name.toLowerCase()))} works at ${said}. Build one first.`;
        if (inRole(base, role).length >= slots) {
            return `There is work here for ${slots} ${def.plural.toLowerCase()}, ${PRODUCER_SLOTS} at each. Build another for more.`;
        }
        return null;
    }
    if (def.building === null) return null;
    const where = PURPOSES[def.building].name.toLowerCase();
    if (slots === 0) return `${capital(withArticle(def.name.toLowerCase()))} works in ${withArticle(where)}. Give a building that purpose first.`;
    if (inRole(base, role).length >= slots) {
        return `The ${where} has room for ${slots} ${slots === 1 ? def.name.toLowerCase() : def.plural.toLowerCase()}. A bigger one, or another, has room for more.`;
    }
    return null;
};

/** Give a stationed member a role, or none. One role each: this replaces whatever they had. */
export const assignRole = (base: Base, characterId: string, role: RoleId | null): Base => ({
    ...base,
    stationed: (base.stationed ?? []).map(one => (one.characterId === characterId ? { ...one, role } : one)),
    updatedAt: new Date()
});

/** How much more the storehouses hold, for the base's Quartermasters. */
export const quartermasterRoom = (base: Base, people: Map<string, Character>, storehouses: number): number =>
    Math.floor(storehouses * QUARTERMASTER_SHARE * roleStrength(base, 'quartermaster', people));

/** Whether a member has a role but no room to work in it: past its slots, so idle. */
export const isIdle = (base: Base, characterId: string): boolean => {
    const station = (base.stationed ?? []).find(one => one.characterId === characterId);
    const role = station ? roleOf(station) : null;
    if (!role) return false;
    return inRole(base, role).findIndex(one => one.characterId === characterId) >= roleSlots(base, role);
};
