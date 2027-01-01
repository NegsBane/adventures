/**
 * Recruits and hiring at a base — the plan's *Recruits* and *Hiring at a base*.
 *
 * Companions in this game are rare and cannot be re-rolled, and a base keeps to that:
 *
 * - **Who comes, and their answer, are fixed** by the base's seed and the day they come
 *   (`Visitors.arrivalsOver`): waiting or reloading changes nothing. A recruit comes to a Keep
 *   (level 4) now and then; an Innkeeper at work and a comfortable tavern bring them oftener
 *   (`recruitDraw`), and never change what anyone answers (`JOIN_SHARE`, drawn on its own).
 * - **Who they are** leans toward the base: their people toward its land, their trade and a
 *   skill toward its specialization, or its land where it has none (`recruitFor`). A dwarf
 *   miner at a mining outpost in the hills.
 * - **Where they go:** into the active party if there is room, or stationed at the base, even
 *   with six in the party: a stationed member is not in the party, so this is the one way past
 *   the limit. Guild hiring in a town is unchanged, and still refused at six.
 *
 * Numbers are placeholders. Pure.
 */

import { Character } from '../../character-builder/types/Character';
import { withOwnLooks } from '../../character-builder/utils/Appearances';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { advanceToLevel } from '../../character-builder/utils/ExperienceSystem';
import { RACES } from '../../character-builder/data/Races';
import { CLASSES } from '../../character-builder/data/Classes';
import { PROFESSIONS } from '../../character-builder/data/Professions';
import { BACKGROUNDS } from '../../character-builder/data/Backgrounds';
import { personName, sexOfName } from '../../game-map/data/Names';
import { COMPANION_NAMES } from '../../game-map/utils/Spawning';
import { Biome } from '../../world/types/Biome';
import { createRng, Rng } from '../../../shared/utils/Rng';
import { Base } from '../types/Base';
import { SpecializationId } from './Specializations';
import { servingBuildings, Building } from './Buildings';
import { comfortOf } from './Comfort';
import { levelOf } from './Prestige';
import { stationsAt } from './Stationing';
import { roleOf } from './Roles';
import { withBestWeapon } from '../../character-builder/utils/StartingEquipment';

/** The level recruits come to: a Keep. */
export const KEEP = 4;
/** The share of recruits who will join, fixed when they come. */
export const JOIN_SHARE = 0.6;
/** What an Innkeeper at work does to the chance a recruit comes. */
export const INNKEEPER_DRAW = 1.5;
/** The tavern comfort that doubles it, and the most it adds. */
export const COMFORT_FOR_DOUBLE = 12;
export const COMFORT_DRAW_MOST = 1;
/** The levels a recruit has in the skill they lean to, over what they would have. */
export const RECRUIT_LIFT = 3;
/** How much likelier the people of the land are than anyone else. */
export const RACE_LEAN = 3;

/** The base's tavern, if it has one: a building given that purpose (`Buildings.ts`). */
export const tavernOf = (base: Base): Building | null =>
    servingBuildings(base, 0).find(one => one.purpose === 'tavern')?.building ?? null;

/** How comfortable its tavern is (`Comfort.ts`): 0 with none. */
export const tavernComfort = (base: Base): number => {
    const tavern = tavernOf(base);
    return tavern ? comfortOf(base, 0, tavern).comfort : 0;
};

/** Whether an Innkeeper is stationed in the role: their being there is what counts, as a Trader's is. */
export const hasInnkeeper = (base: Base): boolean =>
    tavernOf(base) !== null && stationsAt(base).some(one => roleOf(one) === 'innkeeper');

/** What the Innkeeper and the tavern's comfort do to the chance a recruit comes. */
export const recruitDraw = (base: Base): number =>
    (hasInnkeeper(base) ? INNKEEPER_DRAW : 1) * (1 + Math.min(COMFORT_DRAW_MOST, tavernComfort(base) / COMFORT_FOR_DOUBLE));

/** Whether recruits come to a base at all: a Keep. */
export const recruitsCome = (base: Base): boolean => levelOf(base).level >= KEEP;

/** The people of each land, a little likelier there. */
const PEOPLE: Record<Biome, string[]> = {
    [Biome.Ocean]: ['human'], [Biome.Coast]: ['human', 'halfling'], [Biome.Grassland]: ['human', 'halfling'],
    [Biome.Forest]: ['elf', 'gnome'], [Biome.Hills]: ['dwarf', 'halfling'], [Biome.Mountains]: ['dwarf'],
    [Biome.Desert]: ['cinderscale', 'human'], [Biome.Swamp]: ['orc', 'fenhorn'], [Biome.Tundra]: ['dwarf', 'human']
};

/** A specialization's trade, classes and skill. */
const TRADES: Record<SpecializationId, { professions: string[]; classes?: string[]; skill: string }> = {
    mining: { professions: ['artisan', 'blacksmith'], skill: 'mining' },
    lumber: { professions: ['hunter', 'artisan'], classes: ['ranger', 'druid'], skill: 'woodcutting' },
    farmstead: { professions: ['farmer'], classes: ['druid', 'ranger'], skill: 'farming' },
    forge: { professions: ['blacksmith'], skill: 'smithing' },
    fortress: { professions: ['soldier', 'guard'], classes: ['fighter', 'paladin'], skill: 'melee_weapons' },
    trading: { professions: ['merchant', 'innkeeper'], classes: ['bard', 'rogue'], skill: 'persuasion' }
};

/** The skill a land leans to, where the base has no specialization. */
const LAND_SKILLS: Record<Biome, string> = {
    [Biome.Ocean]: 'survival', [Biome.Coast]: 'survival', [Biome.Grassland]: 'farming', [Biome.Forest]: 'woodcutting',
    [Biome.Hills]: 'mining', [Biome.Mountains]: 'mining', [Biome.Desert]: 'survival', [Biome.Swamp]: 'herbalism', [Biome.Tundra]: 'survival'
};

/** What a recruit at this base leans toward: their people, trade, classes and skill. */
export const leaningOf = (base: Base): { people: string[]; professions: string[]; classes: string[]; skill: string } => {
    const special = (base.specializations ?? [])[0] as SpecializationId | undefined;
    const trade = special ? TRADES[special] : undefined;
    return {
        people: PEOPLE[base.biome] ?? [],
        professions: trade?.professions ?? [],
        classes: trade?.classes ?? [],
        skill: trade?.skill ?? LAND_SKILLS[base.biome] ?? 'survival'
    };
};

const leanPick = <T extends { id: string }>(rng: Rng, all: T[], leaning: string[], weight: number): T =>
    rng.pickWeighted(all.map(one => ({ value: one, weight: leaning.includes(one.id) ? weight : 1 })));

/**
 * The recruit a visitor is: the same person whenever they are made, from the base's seed and
 * the visitor. At the base's level, at least 1.
 */
export const recruitFor = (base: Base, visitorId: string): Character => {
    const rng = createRng(base.seed).derive(`recruit:${visitorId}`);
    const leaning = leaningOf(base);
    const race = leanPick(rng.derive('race'), RACES, leaning.people, RACE_LEAN);
    const characterClass = leaning.classes.length > 0
        ? leanPick(rng.derive('class'), CLASSES, leaning.classes, RACE_LEAN)
        : rng.derive('class').pick(CLASSES);
    const profession = leaning.professions.length > 0
        ? (PROFESSIONS.find(one => one.id === rng.derive('trade').pick(leaning.professions)) ?? rng.derive('trade').pick(PROFESSIONS))
        : rng.derive('trade').pick(PROFESSIONS);
    const background = rng.derive('background').pick(BACKGROUNDS);
    const made = CharacterStorage.createBaseCharacter(
        personName(rng.derive('name'), COMPANION_NAMES), 'ai', race.id, characterClass.id, profession.id, background.id, 'companion_default'
    );
    made.sex = sexOfName(made.name);
    withOwnLooks(made, rng);
    advanceToLevel(made, Math.max(1, levelOf(base).level));
    withBestWeapon(made);
    /* The skill they lean to, theirs or newly: a few levels over what they had. */
    const skill = made.skills[leaning.skill];
    made.skills[leaning.skill] = { level: (skill?.level ?? 0) + RECRUIT_LIFT, bonus: skill?.bonus ?? 0, experience: skill?.experience ?? 0 };
    /* An id of their own, the same each time, so they are one person. */
    return { ...made, id: `recruit_${base.id}_${visitorId}` };
};

/** What a recruit says, by their answer. */
export const recruitLine = (who: Character, joins: boolean, base: Base): string => joins
    ? `${who.name} the ${who.race.name} ${who.characterClass.name} would join, with the party or here at ${base.name}.`
    : `${who.name} the ${who.race.name} ${who.characterClass.name} has heard of ${base.name}, but will not join, and goes on.`;
