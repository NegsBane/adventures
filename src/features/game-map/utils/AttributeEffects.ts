/**
 * What each attribute does, for the character sheet's hover tips.
 *
 * A player with a point to spend could see six numbers and no reason to pick any of them — not
 * even which one raises focus. So each attribute says three things:
 *
 * - **what it does**, in the game as it is: every line below is a rule in the code, named where
 *   it lives, so a rule that changes has one place here to change with it;
 * - **what one more point would change**, for this character, worked out by the same functions
 *   the game uses (`maxFocusOf`, `calculateHealth`, `calculateCarryingCapacity`) — which matters
 *   because focus and health only move on every *second* point, and saying "+1 focus" when the
 *   point would buy nothing is the kind of quiet lie this is meant to end;
 * - **the skills it carries** (`SKILLS`) and **the base jobs it suits** (`ROLES`), read from those
 *   tables, so a skill or a job added later is listed without anyone remembering to.
 */

import { Character, calculateHealth, calculateCarryingCapacity } from '../../character-builder/types/Character';
import { SKILLS } from '../../character-builder/types/Skills';
import { maxFocusOf } from '../../magic/utils/Casting';
import { ROLES } from '../../bases/data/Roles';

export type Attribute = keyof Character['attributes'];

/** The rules each attribute feeds, in the words to show a player. */
const RULES: Record<Attribute, string[]> = {
    strength: [
        'Carrying: 5 lb more for every point (`calculateCarryingCapacity`).',
        'Melee attacks: added to every swing.',
        'Holding your ground: resisting being shoved, held, webbed or frozen in place.'
    ],
    dexterity: [
        'Turn order: added to initiative when a fight starts.',
        'Defence: added to dodging every attack, and to diving clear of a spell\'s blast.',
        'Ranged attacks: added to every shot.'
    ],
    constitution: [
        'Health: every second point adds 1 to maximum health.',
        'Resisting poison, disease and venom.'
    ],
    intuition: [
        'Focus: the higher of Intuition and Knowledge sets it — 1 more for every second point.',
        'Prayers: how hard a cleric\'s Religion spells are to resist.',
        'Resisting fear, charm, sleep, blindness and paralysis.',
        'Spotting traps and hidden doors, when the party\'s best at it looks.'
    ],
    knowledge: [
        'Focus: the higher of Knowledge and Intuition sets it — 1 more for every second point.',
        'Spells: how hard every spell but a prayer is to resist.'
    ],
    charisma: [
        'The talking skills: persuading, deceiving and performing — and handling animals, taming them at a base.'
    ]
};

/* The backticked names are for whoever reads this file; a player sees the sentence without them. */
const plain = (line: string): string => line.replace(/\s*\(`[^`]+`\)/g, '');

export const attributeRules = (attribute: Attribute): string[] => RULES[attribute].map(plain);

const NAMES: Record<Attribute, string> = {
    strength: 'Strength', dexterity: 'Dexterity', constitution: 'Constitution',
    intuition: 'Intuition', knowledge: 'Knowledge', charisma: 'Charisma'
};

const withMore = (character: Character, attribute: Attribute, points: number): Character => ({
    ...character,
    attributes: { ...character.attributes, [attribute]: character.attributes[attribute] + points }
});

/**
 * What one more point here would change for this character, said plainly — including when it
 * would change nothing on its own, and what would.
 */
export const nextPointGains = (character: Character, attribute: Attribute): string[] => {
    const one = withMore(character, attribute, 1);
    const two = withMore(character, attribute, 2);
    const gains: string[] = [];

    if (attribute === 'knowledge' || attribute === 'intuition') {
        const now = maxFocusOf(character);
        const after = maxFocusOf(one);
        if (after > now) {
            gains.push(`Focus ${now} → ${after}.`);
        } else {
            const other: Attribute = attribute === 'knowledge' ? 'intuition' : 'knowledge';
            gains.push(maxFocusOf(two) > now
                ? `Focus stays ${now}: it rises on every second point, so the next point here would raise it.`
                : `Focus stays ${now}: ${NAMES[other]} is higher, and it is the higher one that counts.`);
        }
    }

    /*
     * Health and carrying as a difference, not as totals: the sheet's figures include what the
     * formula alone does not (a backpack's room), and two totals that disagree would read as a
     * mistake. Focus is derived, the same on the sheet as here, so it can show both ends.
     */
    if (attribute === 'constitution') {
        const gain = calculateHealth(one) - calculateHealth(character);
        gains.push(gain > 0
            ? `+${gain} maximum health.`
            : 'Maximum health does not change: it rises on every second point, so the next point here would raise it.');
    }

    if (attribute === 'strength') {
        gains.push(`+${calculateCarryingCapacity(one) - calculateCarryingCapacity(character)} lb carrying capacity.`);
        gains.push('+1 to melee attacks.');
    }

    if (attribute === 'dexterity') gains.push('+1 to initiative, dodging and ranged attacks.');

    return gains;
};

/** The skills an attribute carries, by name. */
export const skillsOf = (attribute: Attribute): string[] =>
    Object.values(SKILLS).filter(skill => skill.attribute === attribute).map(skill => skill.name);

/** The jobs at a base an attribute suits, by name. */
export const baseJobsOf = (attribute: Attribute): string[] =>
    Object.values(ROLES).filter(role => role.attribute === attribute).map(role => role.name);
