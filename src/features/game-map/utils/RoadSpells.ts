/**
 * What somebody can cast on the road, for the Actions card of the overland (`components/RoadSpells.tsx`).
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { isOutward, isThrown } from '../../live-world/utils/LiveCombat';
import { isUtilitySpell, Spell } from '../../magic/types/Spell';
import { castSpell, focusOf, refusalFor } from '../../magic/utils/Casting';
import { describeSpell } from '../../magic/utils/Describe';
import { castableSpellsFor } from '../../magic/utils/Power';

export interface RoadSpell {
    spell: Spell;
    /** Why not, in a sentence, or null. */
    refusal: string | null;
    reading: string;
    /** Thrown with F where the leader looks, once it is made ready here. */
    thrown: boolean;
}

/** Said where the flat map leaves out the spells that hurt. */
export const FLAT_ROAD_NOTE = 'Spells that hurt are kept for a fight: there is nobody on the road to cast them at.';

/**
 * What somebody can cast on the road, each with why not where it cannot be.
 *
 * In the live world every spell is there: one that is thrown flies where they look. The flat
 * map has no F key and nobody on the road to aim at, so it offers what its towns offer between
 * fights: the spells for using rather than fighting (`isUtilitySpell`), each cast on the spot.
 */
export const roadSpellsOf = (caster: Character, fighting: boolean, flat = false): RoadSpell[] =>
    castableSpellsFor(caster).filter(spell => !flat || isUtilitySpell(spell)).map(spell => ({
        spell,
        refusal: refusalFor(caster, spell)
            ?? (!flat && isOutward(spell) && !fighting ? `There is nobody here to cast ${spell.name} at. It is for a fight.` : null),
        reading: !flat && isThrown(spell) ? `${describeSpell(spell)} Its number throws it where you look, and F throws it again.` : describeSpell(spell),
        thrown: !flat && isThrown(spell)
    }));

/** Whom a spell for one's own reaches on the road: the caster, whoever is hurt worst, or everybody. As in the live world. */
export const reachedOnRoad = (caster: Character, spell: Spell, party: Character[]): Character[] => {
    if (spell.shape.kind !== 'single') return party;
    if (spell.delivery.kind === 'self' || !spell.payloads.some(one => one.kind === 'healing')) return [caster];
    return [[...party].sort((a, b) => a.currentHealth / a.maxHealth - b.currentHealth / b.maxHealth)[0] ?? caster];
};

export interface RoadCast {
    /** Why it did not happen, or null. Nothing was spent then. */
    refusal: string | null;
    /** For the log, in order. */
    lines: string[];
    /** Whoever is different now, the caster among them: theirs to save. */
    changed: Character[];
}

/**
 * Casts a spell on the flat map's road, by the rules a camp or a town has: it costs its focus and
 * takes no time. It changes the characters themselves, as `castSpell` does; saving is the caller's.
 */
export const castOnRoad = (caster: Character, spell: Spell, party: Character[], items: Item[]): RoadCast => {
    const no = (refusal: string): RoadCast => ({ refusal, lines: [], changed: [] });
    const refusal = refusalFor(caster, spell);
    if (refusal) return no(refusal);
    if (!isUtilitySpell(spell)) return no(`There is nobody here to cast ${spell.name} at. It is for a fight.`);
    const reached = reachedOnRoad(caster, spell, party);
    /* Its focus is paid here, once, whoever it reaches. */
    const result = castSpell({
        caster, spell: { ...spell, focus: 0 }, items,
        targets: reached.map(one => ({ character: one, friendly: true, self: one.id === caster.id }))
    });
    if (!result.ok) return no(result.refusal ?? `${spell.name} does nothing here.`);
    caster.focus = Math.max(0, focusOf(caster) - spell.focus);
    return { refusal: null, lines: result.entries, changed: [caster, ...reached.filter(one => one.id !== caster.id)] };
};
