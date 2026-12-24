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

/**
 * How hard blows are beside the ones of a fight with turns. There a round is one blow each; here
 * everybody strikes about once a second, and nobody should fall before they could do anything.
 */
const PACE = { party: 0.75, foes: 0.4 } as const;
const GLANCING = 0.4;
const HEAVY = 1.8;
const BEHIND = 1.35;

export interface Blow {
    damage: number;
    downed: boolean;
    lines: string[];
    /** Over their head. */
    note: string;
    big: boolean;
}

export const strikeBlow = (options: {
    attacker: Character;
    defender: Character;
    items: Item[];
    byParty: boolean;
    heavy: boolean;
    behind: boolean;
    shot: boolean;
    rollFn?: () => number;
}): Blow => {
    const { attacker, defender, items, byParty, heavy, behind, shot, rollFn } = options;
    const result = resolveAttack({
        attacker,
        defender,
        items,
        rollFn,
        checkRollFn: rollFn,
        flanked: behind,
        distance: shot ? 4 : 1,
        glancing: GLANCING,
        force: (byParty ? PACE.party : PACE.foes) * (heavy ? HEAVY : 1) * (behind ? BEHIND : 1)
    });
    const lines = [result.description];
    if (result.afflicted) lines.push(`${defender.name} is ${result.afflicted.toLowerCase()}.`);
    return {
        damage: result.damage,
        downed: result.defenderDowned,
        lines,
        note: result.afflicted ? `${result.damage} ${result.afflicted}` : `${result.damage}`,
        big: heavy || behind
    };
};

/** A spell that has reached somebody. Its focus was spent when it was cast. */
export const spellBlow = (caster: Character, spell: Spell, target: Character, friendly: boolean, items: Item[], self = false): CastResult =>
    castSpell({ caster, spell: { ...spell, focus: 0 }, targets: [{ character: target, friendly, self }], items });

const COLORS: Record<Element, string> = {
    fire: '#ff8a3a', frost: '#9adcff', lightning: '#ffe66a', acid: '#b4e04a', poison: '#7fc96a',
    force: '#c8b8ff', radiant: '#ffe9a8', shadow: '#8a6ac8', arcane: '#c08aff'
};
export const colorOfSpell = (spell: Spell): string =>
    spell.payloads.some(one => one.kind === 'healing') ? '#8fe0a0' : COLORS[elementOf(spell.payloads as Array<{ kind: string; element?: Element }>)];

/** Whether it goes to a foe, rather than to oneself and one's own. */
export const isThrown = (spell: Spell): boolean =>
    spell.targets !== 'allies' && spell.delivery.kind !== 'self' && spell.shape.kind !== 'burst';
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
    color: colorOfSpell(spell),
    speed: elementOf(spell.payloads as Array<{ kind: string; element?: Element }>) === 'lightning' ? 34 : 18,
    blast: blastOf(spell),
    own: !isThrown(spell)
});

/** No spell to throw: the engine says that somebody tried. */
export const NO_BOLT: Bolt = { key: '', color: '#888888' };

export const affords = (who: Character, spell: Spell): boolean => focusOf(who) >= spell.focus;

/** What somebody casts when nobody has told them what: the strongest thing they throw and can pay for. */
export const spellToThrow = (who: Character): Spell | null => castableSpellsFor(who)
    .filter(spell => isThrown(spell) && hurts(spell) && affords(who, spell))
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
