/**
 * What a blow or a spell will do, before it is done — `docs/Combat-Experience.md`, 3c.
 *
 * Aiming used to outline a cell and nothing else, so the first sign of a poor choice was
 * *"misses"*. A forecast says the chance and the damage range up front: *62% to hit · 3–9*.
 *
 * ## Asked of the rules, not worked out beside them
 *
 * A blow's check is an opposed d100 each — the attacker's total against the defender's, with
 * flanking, packs, elusiveness, armour, weapon and skill all folded into the two totals inside
 * `resolveAttack`. A second copy of that arithmetic here would drift from the first the day
 * either changed. So the forecast **runs the real thing** on copies of the two characters with
 * the dice held: once with the widest hit and the highest dice, once with the narrowest hit and
 * the lowest. The check reports both totals and both dice, which gives the bonuses exactly, and
 * the chance follows by counting the 10,000 ways two d100s can fall. Spells go through
 * `castSpell` the same way.
 *
 * The damage range is what a hit does: the narrowest, lowest one to the widest, highest one.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { EnhancedSkillCheckResult } from '../../character-builder/utils/SkillCheckSystem';
import { Spell } from '../../magic/types/Spell';
import { castSpell, CastTarget } from '../../magic/utils/Casting';
import { resolveAttack, AttackOptions } from './Combat';

export interface Forecast {
    /** Whole percent, 0 to 100: to hit, or for a spell to land in full. */
    chance: number;
    /** What a landing does, lowest to highest — damage, or healing for a kindness. */
    min: number;
    max: number;
    /**
     * What an ordinary landing does: middling dice at the average margin a landing wins by. The
     * top of the range needs the best die against the worst, which is one throw in ten thousand.
     */
    typical: number;
    /** Whether the numbers are damage or healing. */
    kind: 'damage' | 'heal' | 'none';
    /** What getting partly clear of a spell does: half the damage, or none. */
    onSave?: 'half' | 'none';
    /** Whether a landing can put them down, and whether it surely would. */
    finishes: 'never' | 'maybe' | 'surely';
}

/**
 * The chance that a d100 plus `k` fewer points than the other side's beats the other side's
 * d100 — that is, that the attacker's die exceeds the defender's by more than `k`. Ties go to the
 * defender, as they do in `performEnhancedSkillCheck`.
 */
export const chanceToBeat = (k: number): number => {
    let ways = 0;
    for (let theirs = 1; theirs <= 100; theirs++) {
        ways += Math.max(0, Math.min(100, 100 - Math.max(theirs + k, 0)));
    }
    return ways / 10_000;
};

/** By how much, on average, a landing beats a gap of `k` — the margin that adds damage. */
export const typicalMargin = (k: number): number => {
    let ways = 0;
    let total = 0;
    for (let theirs = 1; theirs <= 100; theirs++) {
        for (let mine = 1; mine <= 100; mine++) {
            const margin = mine - theirs - k;
            if (margin > 0) { ways += 1; total += margin; }
        }
    }
    return ways === 0 ? 0 : total / ways;
};

/** A roll function that makes `rollD100` come up `face`. */
const face = (value: number): number => (value - 1) / 100 + 1e-6;

/** Alternate between the two dice of an opposed check, the checker's first. */
const dice = (mine: number, theirs: number): (() => number) => {
    let turn = 0;
    return () => (turn++ % 2 === 0 ? face(mine) : face(theirs));
};

/** The gap the checker has to beat: the defender's bonuses less the attacker's. */
const gapOf = (check: EnhancedSkillCheckResult): number =>
    (check.opposer.total - check.opposer.roll) - (check.checker.total - check.checker.roll);

/** The dice for the narrowest win over a gap of `k`. */
const narrowest = (k: number): (() => number) => {
    if (-99 - k >= 1) return dice(1, 100);
    if (k + 1 >= 0) return dice(k + 2, 1);
    return dice(1, -k);
};

/** The dice for a win over a gap of `k` by `margin`, as near as two d100s allow. */
const winningBy = (k: number, margin: number): (() => number) => {
    const gap = Math.max(-99, Math.min(99, k + Math.max(1, Math.round(margin))));
    return gap >= 0 ? dice(gap + 1, 1) : dice(1, 1 - gap);
};

const MIDDLE = () => 0.5;
const LOWEST = () => 0;
const HIGHEST = () => 1 - 1e-9;

/** A copy to try things on, so nothing the forecast does reaches the real character. */
const copy = (who: Character): Character => JSON.parse(JSON.stringify(who)) as Character;

const finishing = (min: number, max: number, health: number): Forecast['finishes'] =>
    min >= health ? 'surely' : max >= health ? 'maybe' : 'never';

/** What this blow will do — `AttackOptions` as `resolveAttack` takes them, less the dice. */
export const forecastBlow = (options: Omit<AttackOptions, 'rollFn' | 'checkRollFn'>): Forecast => {
    const health = options.defender.currentHealth;
    const trial = (checkRollFn: () => number, rollFn: () => number) => resolveAttack({
        ...options,
        attacker: copy(options.attacker),
        defender: copy(options.defender),
        rollFn,
        checkRollFn
    });

    const best = trial(dice(100, 1), HIGHEST);
    const k = gapOf(best.check);
    const chance = Math.round(100 * chanceToBeat(k));
    if (!best.hit || chance === 0) {
        return { chance: 0, min: 0, max: 0, typical: 0, kind: 'damage', finishes: 'never' };
    }

    const least = trial(narrowest(k), LOWEST);
    const min = least.hit ? least.damage : best.damage;
    const usual = trial(winningBy(k, typicalMargin(k)), MIDDLE);
    const typical = Math.min(best.damage, Math.max(min, usual.hit ? usual.damage : min));
    return {
        chance, min, max: best.damage, typical, kind: 'damage', finishes: finishing(min, best.damage, health)
    };
};

/**
 * What this spell will do to one of those it covers.
 *
 * `null` when the caster cannot cast it, or it does nothing to them that has a number on it
 * (a ward, a web): a forecast of *100% · 0–0* would say less than nothing.
 */
export const forecastSpell = (options: {
    caster: Character;
    spell: Spell;
    target: CastTarget;
    items: Item[];
}): Forecast | null => {
    const health = options.target.character.currentHealth;
    const trial = (checkRollFn: () => number, rollFn: () => number) => {
        const target = { ...options.target, character: copy(options.target.character) };
        return castSpell({
            caster: copy(options.caster),
            spell: options.spell,
            targets: [target],
            items: options.items,
            rollFn,
            checkRollFn
        });
    };

    const best = trial(dice(100, 1), HIGHEST);
    if (!best.ok) return null;
    const telling = best.outcomes.find(one => one.damage > 0 || one.healed > 0);
    if (!telling) return null;

    const kind = telling.damage > 0 ? 'damage' : 'heal';
    const amount = (outcome: typeof telling | undefined) =>
        outcome ? (kind === 'damage' ? outcome.damage : outcome.healed) : 0;
    const index = best.outcomes.indexOf(telling);

    /* No save at all: it lands, and only the dice vary. */
    if (!telling.check) {
        const least = trial(dice(100, 1), LOWEST);
        const min = amount(least.outcomes[index]);
        const max = amount(telling);
        const typical = amount(trial(dice(100, 1), MIDDLE).outcomes[index]);
        return {
            chance: 100, min, max, typical, kind,
            finishes: kind === 'damage' ? finishing(min, max, health) : 'never'
        };
    }

    const k = gapOf(telling.check);
    const chance = Math.round(100 * chanceToBeat(k));
    const least = trial(chance > 0 ? narrowest(k) : dice(1, 100), LOWEST);
    const min = amount(least.outcomes[index]);
    const max = amount(telling);
    const usual = chance > 0 ? amount(trial(winningBy(k, typicalMargin(k)), MIDDLE).outcomes[index]) : 0;
    const typical = Math.min(max, Math.max(min, usual));
    const onSave = telling.save?.onSuccess === 'half' ? 'half' : telling.save?.onSuccess === 'none' ? 'none' : undefined;
    return {
        chance,
        min: chance > 0 ? min : 0,
        max: chance > 0 ? max : 0,
        typical: chance > 0 ? typical : 0,
        kind,
        onSave,
        finishes: kind === 'damage' && chance > 0 ? finishing(min, max, health) : 'never'
    };
};

/** The forecast in a line: *62% to hit · 3–9 damage · could finish it*. */
export const describeForecast = (forecast: Forecast, verb: 'hit' | 'land' = 'hit'): string => {
    const odds = `${forecast.chance}% to ${verb}`;
    if (forecast.chance === 0) return `${odds} — no chance from here`;
    const range = forecast.min === forecast.max ? `${forecast.max}` : `${forecast.min}–${forecast.max}`;
    const what = forecast.kind === 'heal' ? 'healed' : 'damage';
    const usually = forecast.min === forecast.max ? '' : `, usually ${forecast.typical}`;
    const saved = forecast.onSave === 'half' ? ' (half if they get partly clear)' : '';
    const end = forecast.finishes === 'surely' ? ' · finishes it'
        : forecast.finishes === 'maybe' ? ' · could finish it' : '';
    return `${odds} · ${range} ${what}${usually}${saved}${end}`;
};
