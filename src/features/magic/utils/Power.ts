/**
 * Spell power: the same spell, cast harder.
 *
 * A spell has a power level from 0 — the spell as written — to `MAX_POWER`. A character
 * raises a spell they know instead of learning a new one when they level up; a magic item's
 * tier casts its spell at the matching power (Common 0 … Mythical 5 — see `items/utils/Tiers`).
 *
 * ## One rule for every spell, read off what the spell does
 *
 * Power is applied by **rewriting a copy of the spell** — `empower(spell, level)` — rather
 * than by teaching the resolver about it. Several callers read a spell's payloads directly
 * (the light a glow lays, the cells a shape covers, the ground a wall of flame leaves), and a
 * modified copy is right for all of them at once. It is the pattern items already use when
 * they cast at no focus (`{ ...spell, focus: 0 }`).
 *
 * What grows, by what a payload is:
 *
 * - **damage, healing, burning ground** — +1 at odd levels and a die at even ones: power 1 is
 *   +1, 2 is +1 die, 3 is +1 die +1, 5 is +2 dice +1. *"Add +1 or an additional die."*
 * - **a condition** — lasts a round longer per level (still capped by the condition's own
 *   maximum).
 * - **a boon** — +1 to the attribute per level. **A ward** — +5 per level, on the d100 scale
 *   wards already use.
 * - **a push or pull** — a cell further every two levels.
 * - **light and cleansing** do not grow: brighter light is not a better spell, and a cure is
 *   already a cure. A spell made only of those cannot be raised at all.
 *
 * And every level makes the spell **harder to resist**: `POWER_RESIST_STEP` is added to the
 * caster's side of the opposed check (`Casting.ts`), read from `spell.power` on the copy.
 */

import { Spell, Payload } from '../types/Spell';
import { Character } from '../../character-builder/types/Character';
import { parseDiceNotation } from '../../game-map/utils/Dice';
import { spellsFor, spellById } from '../data/Spellbook';
import { Item } from '../../items/types/Item';
import { itemPower } from '../../items/utils/Tiers';

export const MAX_POWER = 5;

/** Added to the caster's roll per power level, on the d100 opposed check. */
export const POWER_RESIST_STEP = 5;

const GROWS: ReadonlyArray<Payload['kind']> = [
    'damage', 'healing', 'ground', 'condition', 'boon', 'ward', 'shift'
];

/** Whether anything about this spell can grow — and whether its author allowed it to. */
export const canEmpower = (spell: Spell): boolean =>
    spell.empowers !== false && spell.payloads.some(payload => GROWS.includes(payload.kind));

const clampPower = (level: number): number =>
    Math.max(0, Math.min(MAX_POWER, Math.floor(level)));

/**
 * Dice, grown by `level`: a die at every even level, +1 at every odd one.
 *
 * Unparseable dice are returned unchanged rather than guessed at — `1d8+1d6` is a real value
 * on a weapon, and a malformed payload should degrade to *as written*, not to nonsense.
 */
export const growDice = (dice: string, level: number): string => {
    const parsed = parseDiceNotation(dice);
    if (!parsed || level <= 0) return dice;

    const count = parsed.count + Math.floor(level / 2);
    const modifier = parsed.modifier + (level % 2);
    if (modifier === 0) return `${count}d${parsed.sides}`;
    return `${count}d${parsed.sides}${modifier > 0 ? '+' : '-'}${Math.abs(modifier)}`;
};

const grow = (payload: Payload, level: number): Payload => {
    switch (payload.kind) {
        case 'damage':
        case 'healing':
        case 'ground':
            return { ...payload, dice: growDice(payload.dice, level) };
        case 'condition':
            return { ...payload, rounds: payload.rounds + level };
        case 'boon':
            return { ...payload, amount: payload.amount + level };
        case 'ward':
            return { ...payload, amount: payload.amount + level * 5 };
        case 'shift':
            return { ...payload, cells: payload.cells + Math.floor((level + 1) / 2) };
        default:
            return payload;
    }
};

/**
 * The spell at `level`. Level 0, or a spell that cannot grow, comes back unchanged — the
 * same object, so nothing downstream sees a difference it should not.
 */
export const empower = (spell: Spell, level: number): Spell => {
    const at = clampPower(level);
    if (at === 0 || !canEmpower(spell)) return spell;

    return {
        ...spell,
        power: at,
        payloads: spell.payloads.map(payload => grow(payload, at))
    };
};

/** The power a character casts this spell at. Absent is 0. */
export const powerOf = (character: Character, spellId: string): number =>
    clampPower(character.spellPower?.[spellId] ?? 0);

/** The spell as this character casts it. */
export const asCastBy = (character: Character, spell: Spell): Spell =>
    empower(spell, powerOf(character, spell.id));

/** Why a known spell cannot be raised, or `null` if it can. */
export const refusalToRaise = (character: Character, spell: Spell): string | null => {
    if (!canEmpower(spell)) return `${spell.name} does not grow with power.`;
    if (powerOf(character, spell.id) >= MAX_POWER) return `${spell.name} is at full power.`;
    return null;
};

/** A copy of the character with this spell one level higher. Mutates nothing. */
export const raiseSpell = (character: Character, spellId: string): Character => ({
    ...character,
    spellPower: {
        ...(character.spellPower ?? {}),
        [spellId]: clampPower(powerOf(character, spellId) + 1)
    }
});

/** *Flame Dart*, *Flame Dart (power 2)* — for anywhere a spell is named beside its level. */
export const nameAtPower = (spell: Spell, level = spell.power ?? 0): string =>
    level > 0 ? `${spell.name} (power ${level})` : spell.name;

/**
 * Everything this character can cast, each at the power they cast it — the list the spell
 * bar, the aiming preview and the cast itself all read, so the three cannot disagree about
 * how far a raised spell reaches or what it deals.
 */
export const castableSpellsFor = (character: Character): Spell[] =>
    spellsFor(character).map(spell => asCastBy(character, spell));

/**
 * A magic item's spell, at the power its tier gives — Common casts it as written, Mythical at
 * power 5. `undefined` when the item casts nothing, or its spell has left the book.
 */
export const spellOfItem = (item: Item): Spell | undefined => {
    const spell = item.magic?.spellId ? spellById(item.magic.spellId) : undefined;
    return spell ? empower(spell, itemPower(item)) : undefined;
};
