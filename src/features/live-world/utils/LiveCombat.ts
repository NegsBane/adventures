/**
 * A blow in the live world, by the rules the game has always had.
 *
 * The engine says who reached whom, with what, and from where; skill, strength, armour, the
 * weapon's dice and the monster's hide decide what it did (`game-map/utils/Combat.ts`). A blow
 * that lands always hurts, because the player saw it land: where the roll would have missed, it
 * glances.
 */

import { Character } from '../../character-builder/types/Character';
import { tierOf } from '../../world/utils/Threat';
import { Item } from '../../items/types/Item';
import { getEquippedWeapon, resolveAttack } from '../../game-map/utils/Combat';
import { getMovementBudget } from '../../game-map/utils/Movement';
import { isRanged } from '../../game-map/utils/Reach';
import { CastResult, castSpell, focusOf } from '../../magic/utils/Casting';
import { Element, Spell } from '../../magic/types/Spell';
import { elementOf } from '../../magic/utils/Glyphs';
import { castableSpellsFor } from '../../magic/utils/Power';
import { Bolt, Json } from '../types';
import { lookOfSpell } from './SpellLooks';

/**
 * How hard blows are beside the ones of a fight with turns. There a round is one blow each; here
 * everybody strikes about once a second, and nobody should fall before they could do anything.
 */
const PACE = { party: 0.75, foes: 0.4 } as const;
const GLANCING = 0.4;
const HEAVY = 1.8;
const BEHIND = 1.35;

/** Seconds between what a round of a fight with turns would have done: burning, bleeding, focus coming back. */
export const ROUND = 3;

/**
 * The same mercy with spells as with blades: a foe's hurts a little more than half of what its dice
 * say, and takes at most half of all somebody has. Nobody falls from full health to a single bolt
 * they never saw.
 */
const BOLT = { force: 0.55, most: 0.5 } as const;

/**
 * How long a foe that has cast something dear waits before the next, as a part of the time in which
 * its focus comes back: all of it for the weakest, who throw one bolt and then come on with what
 * they have in their hands; a third for a lich, who is there to be feared.
 */
const BETWEEN_SPELLS = [1, 0.8, 0.6, 0.45, 0.35];
/** In milliseconds. Nothing for what costs nothing: every caster keeps a spell or two for ever. */
export const castingRest = (who: Character, spell: Spell): number =>
    spell.focus * ROUND * 1000 * BETWEEN_SPELLS[(who.race ? tierOf(who.race) : 1) - 1];

export interface Blow {
    damage: number;
    downed: boolean;
    lines: string[];
    /** Over their head. */
    note: string;
    big: boolean;
}

/** What a blow with the shaft is worth beside one with the point. */
const SHAFT = 0.5;

export const strikeBlow = (options: {
    attacker: Character;
    defender: Character;
    items: Item[];
    byParty: boolean;
    heavy: boolean;
    behind: boolean;
    shot: boolean;
    /** From a bow, at somebody who has come to arm's length: half as well (`Combat.BOW_UP_CLOSE`). */
    near?: boolean;
    /** With the shaft of a pole, from too near for its point: half of what the point does. */
    shaft?: boolean;
    /** More armor than they wear: a militia's, at its own base. */
    armour?: number;
    rollFn?: () => number;
}): Blow => {
    const { attacker, defender, items, byParty, heavy, behind, shot, near = false, shaft = false, armour = 0, rollFn } = options;
    const result = resolveAttack({
        attacker,
        defender,
        items,
        rollFn,
        checkRollFn: rollFn,
        flanked: behind,
        distance: shot && !near ? 4 : 1,
        glancing: GLANCING,
        extraArmour: armour,
        force: (byParty ? PACE.party : PACE.foes) * (heavy ? HEAVY : 1) * (behind ? BEHIND : 1) * (shaft ? SHAFT : 1)
    });
    const lines = [shaft && result.hit ? `Too near for the point: ${result.description}` : result.description];
    if (result.afflicted) lines.push(`${defender.name} is ${result.afflicted.toLowerCase()}.`);
    return {
        damage: result.damage,
        downed: result.defenderDowned,
        lines,
        note: result.afflicted ? `${result.damage} ${result.afflicted}` : `${result.damage}`,
        big: heavy || behind
    };
};

/** A spell that has reached somebody. Its focus was spent when it was cast. `byFoe`: with a foe's mercy, see `BOLT`. */
export const spellBlow = (caster: Character, spell: Spell, target: Character, friendly: boolean, items: Item[], self = false, byFoe = false): CastResult =>
    castSpell({
        caster, spell: { ...spell, focus: 0 }, targets: [{ character: target, friendly, self }], items,
        ...(byFoe ? { force: BOLT.force, most: (who: Character) => Math.ceil(who.maxHealth * BOLT.most) } : {})
    });

const COLORS: Record<Element, string> = {
    fire: '#ff8a3a', frost: '#9adcff', lightning: '#ffe66a', acid: '#b4e04a', poison: '#7fc96a',
    force: '#c8b8ff', radiant: '#ffe9a8', shadow: '#8a6ac8', arcane: '#c08aff'
};
export const colorOfSpell = (spell: Spell): string =>
    spell.payloads.some(one => one.kind === 'healing') ? '#8fe0a0' : COLORS[elementOf(spell.payloads as Array<{ kind: string; element?: Element }>)];

/** Whether it goes to a foe, rather than to oneself and one's own. */
export const isThrown = (spell: Spell): boolean =>
    spell.targets !== 'allies' && spell.delivery.kind !== 'self' && spell.shape.kind !== 'burst';

/**
 * Whether it goes out from the caster at those who stand against them: a breath, a gust, a shock
 * all around. Such a spell is not thrown, and it is not for the caster's own either.
 */
export const isOutward = (spell: Spell): boolean =>
    spell.targets !== 'allies' && !isThrown(spell)
    && (spell.shape.kind === 'burst' || spell.shape.kind === 'cone' || spell.shape.kind === 'line');

/**
 * Whom a spell that goes out from its caster reaches, of those who stand against them, in cells.
 * A burst reaches all around. A cone or a line goes one way, and nobody says which: it is toward
 * the nearest of them, as whoever casts it would turn.
 */
export const reachedBy = (spell: Spell, from: [number, number], others: Array<{ id: string; at: [number, number] }>): string[] => {
    const off = (at: [number, number]): [number, number] => [at[0] - from[0], at[1] - from[1]];
    if (spell.shape.kind === 'burst') {
        const around = Math.max(1, spell.shape.radius);
        return others.filter(one => Math.max(...off(one.at).map(Math.abs)) <= around).map(one => one.id);
    }
    if (spell.shape.kind !== 'cone' && spell.shape.kind !== 'line') return [];
    const length = Math.max(1, spell.shape.length) + 0.5;
    const near = others.map(one => ({ id: one.id, way: off(one.at), far: Math.hypot(...off(one.at)) }))
        .filter(one => one.far <= length).sort((a, b) => a.far - b.far);
    const first = near.find(one => one.far > 0);
    if (!first) return near.map(one => one.id);
    const ahead: [number, number] = [first.way[0] / first.far, first.way[1] / first.far];
    const cone = spell.shape.kind === 'cone';
    return near.filter(one => {
        const along = one.way[0] * ahead[0] + one.way[1] * ahead[1];
        const beside = Math.abs(one.way[0] * ahead[1] - one.way[1] * ahead[0]);
        /* A quarter turn wide in all, or a lane of one cell. */
        return one.far === 0 || (along > 0 && (cone ? beside <= along + 1e-6 : beside <= 0.75));
    }).map(one => one.id);
};
export const isHealing = (spell: Spell): boolean => spell.payloads.some(one => one.kind === 'healing');
const hurts = (spell: Spell): boolean => spell.payloads.some(one => one.kind === 'damage');

const blastOf = (spell: Spell): number => {
    switch (spell.shape.kind) {
        case 'circle': return Math.min(6, 1.5 + spell.shape.radius * 1.5);
        case 'cone': case 'line': return 2.5;
        default: return 0;
    }
};

export const boltOf = (spell: Spell): Bolt => ({
    key: spell.id,
    kind: lookOfSpell(spell).kind,
    color: lookOfSpell(spell).color ?? colorOfSpell(spell),
    speed: elementOf(spell.payloads as Array<{ kind: string; element?: Element }>) === 'lightning' ? 34 : 18,
    blast: blastOf(spell),
    own: !isThrown(spell)
});

/** No spell to throw: the engine says that somebody tried. */
export const NO_BOLT: Bolt = { key: '', color: '#888888' };

export const affords = (who: Character, spell: Spell): boolean => focusOf(who) >= spell.focus;

/** What somebody casts when nobody has told them what: the strongest thing they throw and can pay for. `free`: only what costs nothing. */
export const spellToThrow = (who: Character, free = false): Spell | null => castableSpellsFor(who)
    .filter(spell => isThrown(spell) && hurts(spell) && affords(who, spell) && (!free || spell.focus === 0))
    .sort((a, b) => b.focus - a.focus)[0] ?? null;

/** How much health a single foe has to have left for a dear spell to be worth it. */
const STRONG = 22;
/** How near to each other two foes stand to be a group, and how near all of it has to be, in cells. */
const TOGETHER = 2;
const IN_REACH = 9;

/**
 * Whether a companion should spend focus on a spell now, instead of what costs nothing: on two foes who
 * stand together, or on one who is strong. One druid ended nearly every fight with a Fireball, also
 * against a single rat, and often sent one more when the last foe was down already.
 */
export const worthDear = (from: [number, number] | undefined, foes: Array<{ at: [number, number] | undefined; health: number; boss?: boolean }>): boolean => {
    const near = foes.filter(one => one.health > 0 && one.at && (!from || Math.hypot(one.at[0] - from[0], one.at[1] - from[1]) <= IN_REACH));
    return near.some((one, index) => one.boss === true || one.health >= STRONG
        || near.some((other, at) => at !== index && Math.max(Math.abs(other.at![0] - one.at![0]), Math.abs(other.at![1] - one.at![1])) <= TOGETHER));
};

/** What somebody breathes or lets loose around them, if they have such a thing and can pay for it: the strongest. */
export const spellOutward = (who: Character): Spell | null => castableSpellsFor(who)
    .filter(spell => isOutward(spell) && affords(who, spell))
    .sort((a, b) => b.focus - a.focus)[0] ?? null;

/** What somebody has for a friend who is hurt. */
export const spellToHeal = (who: Character): Spell | null => castableSpellsFor(who)
    .filter(spell => isHealing(spell) && affords(who, spell))
    .sort((a, b) => b.focus - a.focus)[0] ?? null;

/** Whether they fight from afar: with a bow, or with spells and nothing better in hand. */
const keepsAway = (who: Character, items: Item[], bolt: boolean): number => {
    const weapon = getEquippedWeapon(who, items);
    if (weapon && isRanged(weapon)) return 9;
    return bolt && (!weapon || /staff|orb|wand|rod/i.test(weapon.name)) ? 8 : 0;
};

/** How somebody fights when nobody steers them, in the engine's terms (`FrayMember`). */
export const mannerOf = (who: Character, items: Item[], bolt: Bolt | null): { [key: string]: Json } => {
    const foe = who.controlType === 'monster';
    const threat = who.race ? tierOf(who.race) : 1;
    return {
        skill: foe ? Math.min(0.95, 0.2 + threat * 0.1 + who.level * 0.02) : Math.min(0.95, 0.55 + who.level * 0.03),
        swift: Math.min(5.2, 2.2 + 0.25 * getMovementBudget(who, items)),
        pace: foe ? 0.7 + threat * 0.05 : 1,
        keeps: keepsAway(who, items, bolt !== null && !bolt.own)
    };
};

export const healthPart = (who: Character): number =>
    (who.currentHealth <= 0 ? 0 : Math.max(0.01, Math.min(1, who.currentHealth / Math.max(1, who.maxHealth))));
