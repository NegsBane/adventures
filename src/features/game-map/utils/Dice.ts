/**
 * Dice notation parsing and rolling.
 *
 * `Item.damage` holds strings like "1d8" or "2d6+1" that were display-only until now.
 * Combat (see Combat.ts) turns them into numbers here.
 *
 * Rolls take an injectable roll function so tests can be deterministic. Combat damage is
 * deliberately NOT drawn from the seeded world RNG — per ADR-005, fights are not replayable.
 */

export interface DiceNotation {
    count: number;
    sides: number;
    modifier: number;
}

/** `[n]d<sides>[+/-mod]`, case-insensitive, whitespace tolerant. */
const DICE_PATTERN = /^\s*(\d*)\s*d\s*(\d+)\s*(?:([+-])\s*(\d+))?\s*$/i;

/**
 * Parse dice notation. Returns null for anything unrecognised rather than throwing, so a
 * malformed item in the catalog degrades to "no damage dice" instead of breaking combat.
 */
export const parseDiceNotation = (notation: string): DiceNotation | null => {
    if (typeof notation !== 'string') return null;

    const match = DICE_PATTERN.exec(notation);
    if (!match) return null;

    const [, rawCount, rawSides, sign, rawModifier] = match;

    // "d6" means one die.
    const count = rawCount === '' ? 1 : parseInt(rawCount, 10);
    const sides = parseInt(rawSides, 10);
    if (count < 1 || sides < 1) return null;

    const magnitude = rawModifier ? parseInt(rawModifier, 10) : 0;
    const modifier = sign === '-' ? -magnitude : magnitude;

    return { count, sides, modifier };
};

/** Smallest possible result, floored at 0 — a roll never heals. */
export const minimumRoll = (dice: DiceNotation): number =>
    Math.max(0, dice.count + dice.modifier);

/** Largest possible result. */
export const maximumRoll = (dice: DiceNotation): number =>
    Math.max(0, dice.count * dice.sides + dice.modifier);

/** Mean result, used for previews and balance checks. */
export const averageRoll = (dice: DiceNotation): number =>
    Math.max(0, dice.count * ((dice.sides + 1) / 2) + dice.modifier);

/**
 * Roll parsed dice.
 *
 * @param rollFn Returns a float in [0, 1). Defaults to Math.random.
 */
export const rollDice = (dice: DiceNotation, rollFn: () => number = Math.random): number => {
    let total = 0;
    for (let i = 0; i < dice.count; i++) {
        total += Math.floor(rollFn() * dice.sides) + 1;
    }
    // Damage floors at 0: a large negative modifier must not restore health.
    return Math.max(0, total + dice.modifier);
};

/**
 * Parse and roll in one step. Unparseable notation yields `fallback`, letting callers
 * supply an unarmed-damage default.
 */
export const rollDamage = (
    notation: string | undefined,
    rollFn: () => number = Math.random,
    fallback = 0
): number => {
    if (!notation) return fallback;
    const dice = parseDiceNotation(notation);
    if (dice) return rollDice(dice, rollFn);

    const terms = parseDiceTerms(notation);
    return terms === null ? fallback : rollTerms(terms, rollFn);
};

/** One term of a compound roll: dice, or a flat number, added or taken away. */
export interface DiceTerm {
    sign: 1 | -1;
    count: number;
    /** 0 for a flat number, where `count` is the number itself. */
    sides: number;
}

const TERM_PATTERN = /([+-]?)\s*(\d*)\s*(d\s*(\d+))?/gi;

/**
 * Notation with more than one kind of die — `1d8+1d6`, `1d6+1d4+2`.
 *
 * Several of the finest weapons in the catalogue are written this way — a Flame-tongue Sword
 * is a longsword plus a d6 of fire — and `parseDiceNotation` reads only one die and a
 * modifier, so every one of them failed to parse and **rolled the fallback: 1 damage**. A
 * legendary sword hit for less than a kitchen knife. `null` for anything that is not a
 * clean sum of dice and numbers.
 */
export const parseDiceTerms = (notation: string): DiceTerm[] | null => {
    if (typeof notation !== 'string') return null;
    const compact = notation.replace(/\s+/g, '');
    if (!/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/i.test(compact)) return null;

    const terms: DiceTerm[] = [];
    for (const match of compact.matchAll(TERM_PATTERN)) {
        const [, sign, rawCount, die, rawSides] = match;
        if (!rawCount && !die) continue;
        const sides = die ? parseInt(rawSides, 10) : 0;
        const count = rawCount === '' ? 1 : parseInt(rawCount, 10);
        terms.push({ sign: sign === '-' ? -1 : 1, count, sides });
    }
    return terms.length > 0 ? terms : null;
};

/** Roll every term and add them up, floored at 0 like any other roll. */
export const rollTerms = (terms: DiceTerm[], rollFn: () => number = Math.random): number =>
    Math.max(0, terms.reduce((total, term) => {
        if (term.sides === 0) return total + term.sign * term.count;
        let rolled = 0;
        for (let i = 0; i < term.count; i++) rolled += Math.floor(rollFn() * term.sides) + 1;
        return total + term.sign * rolled;
    }, 0));
