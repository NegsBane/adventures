/**
 * What a skill is tried on in the live world, where nobody points at a cell.
 *
 * On the flat map a skill is chosen and then aimed with a click. In three dimensions there is only
 * what lies ahead, and it was tried on that alone, whatever stood there: "Tend them" on a wall,
 * "Read the ground" on a barrel. The table said that it does not apply, and nothing was said to the
 * player. So the thing that is meant is looked for: what lies ahead, then what is underfoot, then
 * what is close by. Someone to be helped may be oneself, or a companion whom the stage does not show.
 *
 * And where there is nothing it could be tried on, that is said, each time (`nothingFor`).
 */

import { Character } from '../../character-builder/types/Character';
import { Position, Room } from '../../room-editor/types/Room';
import { MapEntity, MapInstance } from '../../world/types/World';
import { activeConditions } from '../../magic/utils/Conditions';
import { findPlacementAt } from './Spawning';
import { SkillTarget, SkillUse, UseContext, usesAgainst, Offered } from './SkillUses';

/** What is tried, on whom, and what the table needs to know about it. */
export interface AimedSkill {
    target: SkillTarget;
    context: UseContext;
}

export interface AimField {
    map: MapInstance;
    templates: Map<string, Room>;
    charactersById: Map<string, Character>;
    /** Whoever tries it, and where they stand on the map. */
    actor: Character;
    self: MapEntity;
}

const same = (a: Position, b: Position): boolean => a.x === b.x && a.y === b.y;
const stride = (a: Position, b: Position): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * Everything on a cell that a skill could be tried on: each of those who stand there, what somebody
 * put there, and the ground. All of them, because in the live world many share a cell: whoever of the
 * party is not on the stage is where the leader is.
 */
export const targetsAt = (field: AimField, at: Position): AimedSkill[] => {
    const { map, templates, charactersById, actor, self } = field;
    const context = { map, templates, actor, from: self.position };
    const people = map.entities.filter(one => same(one.position, at)).flatMap((entity): AimedSkill[] => {
        const who = charactersById.get(entity.characterId);
        return who ? [{ target: { kind: 'creature', at, entity, who }, context: { ...context, friendly: entity.faction === 'party' } }] : [];
    });
    const marker = findPlacementAt(map, templates, at);
    return [
        ...people,
        ...(marker ? [{ target: { kind: 'marker' as const, at, marker }, context }] : []),
        { target: { kind: 'ground', at }, context }
    ];
};

/** What could be tried on something of a cell, each use once, whoever or whatever it would be for. */
export const offersAt = (field: AimField, at: Position): Offered[] => {
    const byUse = new Map<string, Offered>();
    targetsAt(field, at).forEach(({ target, context }) => usesAgainst(target, context)
        .forEach(one => { if (!byUse.has(one.use.id)) byUse.set(one.use.id, one); }));
    return [...byUse.values()];
};

const health = (who: Character): number => Math.max(0, who.currentHealth) / Math.max(1, who.maxHealth);

/**
 * What a use is meant for from where somebody stands, looking at `ahead`; null if there is nothing.
 *
 * Of people whoever lies there comes first, then whoever looks worst: a healer who bends down does
 * not do it for a scratch. Of all else the nearest to where they look.
 */
export const aimSkill = (use: SkillUse, field: AimField, ahead: Position): AimedSkill | null => {
    const here = field.self.position;
    const around: Position[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) around.push({ x: here.x + dx, y: here.y + dy });
    const front = stride(here, ahead) <= 1 ? ahead : here;
    around.sort((a, b) => Number(same(b, front)) - Number(same(a, front)) || Number(same(b, here)) - Number(same(a, here))
        || Math.hypot(a.x - front.x, a.y - front.y) - Math.hypot(b.x - front.x, b.y - front.y));

    const fits = around.flatMap(at => targetsAt(field, at)).filter(one => use.applies(one.target, one.context));
    const people = fits.filter(one => one.target.kind === 'creature' && one.context.friendly);
    if (people.length === 0) return fits[0] ?? null;
    return [...people].sort((a, b) => (a.target.kind === 'creature' && b.target.kind === 'creature'
        ? health(a.target.who) - health(b.target.who) : 0))[0];
};

/** Why a skill came to nothing: there is nothing here it could be tried on. */
export const nothingFor = (use: SkillUse, field: AimField): string => {
    const { map, charactersById, self } = field;
    const ours = map.entities.filter(one => one.faction === 'party' && stride(one.position, self.position) <= 1)
        .flatMap(one => charactersById.get(one.characterId) ?? []);
    switch (use.id) {
        case 'tend': return ours.some(who => who.currentHealth < who.maxHealth)
            ? 'Their wounds are dressed already. What is left wants a night\'s sleep, a potion or a healing spell.'
            : 'Nobody here is hurt.';
        case 'steady_nerves': return ours.some(who => activeConditions(who).length > 0)
            ? 'What is on them does them good. There is nothing to talk them out of.' : 'Nothing has hold of anybody here.';
        case 'free_them': return 'Nobody here is caught in anything.';
        case 'cow': return 'There is no enemy near enough to frighten.';
        case 'disarm_trap': return 'There is no trap here that anybody has seen.';
        case 'pick_lock': return 'Nothing here is locked.';
        case 'break_lock': return 'Nothing here is locked.';
        case 'force_way': return 'There is nothing here to lift out of the way.';
        case 'decipher': return 'There is nothing written here.';
        case 'read_ground': return 'There is no open ground here to read.';
        default: return `There is nothing here to try that on: ${use.name.toLowerCase()}.`;
    }
};
