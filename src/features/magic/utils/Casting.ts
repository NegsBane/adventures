/**
 * Casting a spell.
 *
 * The whole of magic's resolution, and it is **one code path for every spell in the catalogue**
 * — a fireball and a cure and a hex all come through here, differing only in the facets they
 * carry. That is what the vocabulary bought (`types/Spell.ts`).
 *
 * ## It is the same check an attack runs
 *
 * `resolveAttack` opposes the attacker's `melee_weapons` against the defender's `dodge`, with
 * the defender's armour as their equipment bonus, and adds damage for a decisive margin. A cast
 * opposes the caster's **casting skill** against whatever `saveFor` says resists this payload.
 * Everything else — d100 each side, encumbrance, injuries, skill progression — is inherited
 * rather than rewritten.
 *
 * Three things fall out of that, all of them wanted:
 *
 * - **Spells level through use**, like every other skill. No second progression system.
 * - **An armoured wizard is a worse wizard**, because encumbrance already penalises the check.
 * - **The caster is always the checker**, so `check.success` means *the spell got through* and
 *   its negation means *they saved*, for every payload in the game.
 *
 * ## One defence per payload
 *
 * An aimed payload takes the armour path: armour as the defender's equipment bonus, and armour
 * again as flat mitigation on what gets through. It gets **no second save**. Counting armour
 * twice would make every aimed spell quietly half as good as the number on its card — a fault
 * that never announces itself and just makes magic feel weak. `saveFor` is the only place that
 * decides, and it decides once.
 *
 * ## Damage is not seeded
 *
 * Deliberately, and consistently with `Dice.ts`: fights are not replayable (ADR-005 is about
 * the *world*, not about a die). `rollFn` and `checkRollFn` are separate so a caller can fix
 * one and vary the other — "given that it lands, how much" and "does it land" are different
 * questions.
 */

import { Character } from '../../character-builder/types/Character';
import {
    performEnhancedSkillCheck,
    createEnhancedCharacterParticipant,
    SkillCheckType,
    EnhancedSkillCheckResult
} from '../../character-builder/utils/SkillCheckSystem';
import { Item } from '../../items/types/Item';
import { rollDamage } from '../../game-map/utils/Dice';
import { COMBAT, calculateArmorBonus, damageFloor, isDowned } from '../../game-map/utils/Combat';
import { Spell, Payload, Save, Element, saveFor, isKindness } from '../types/Spell';
import { reaches, catchesCaster } from './Areas';
import { applyCondition, wardAgainst, cleanse } from './Conditions';
import { gearSaveBonus, gearResists, gearAttributeBonus } from './Gear';
import { traitsOf } from '../../character-builder/utils/Abilities';
import { conditionById } from '../data/Conditions';
import { POWER_RESIST_STEP } from './Power';

/**
 * How much focus a character has to spend, and how much they could.
 *
 * `maxFocus` is **derived rather than stored**, which is a deliberate departure from the plan.
 * A stored maximum has to be recomputed everywhere a level or an attribute moves — `maxHealth`
 * already has to be, in character creation and again in attribute allocation, and the comment
 * there records that it was once two copies that drifted. Deriving it cannot go stale.
 *
 * Only *current* focus is stored, and an absent value means full: a character saved before
 * magic existed opens their first fight with everything available rather than with nothing.
 */
export const maxFocusOf = (character: Character): number => {
    const casting = Math.max(
        character.attributes.knowledge,
        character.attributes.intuition
    );
    return Math.max(1, Math.floor(casting / 2) + character.level * 2);
};

/** Focus in hand. Absent means full — see above. */
export const focusOf = (character: Character): number =>
    character.focus ?? maxFocusOf(character);

/** Focus regained for each step taken out of combat, in a location or on the overworld. */
export const FOCUS_PER_STEP = 1;

/**
 * Focus after one step out of combat, or `null` when nothing changes.
 *
 * Asked for: before this, focus came back only by resting or camping, so a caster who emptied
 * it in one fight walked into the next with nothing. Walking is the clock out of combat, the
 * one conditions and fires already run on, so standing still regains nothing. Nobody at no
 * health regains anything: nobody recovers focus lying on the floor.
 */
export const focusAfterStep = (character: Character): number | null => {
    if (character.currentHealth <= 0) return null;

    const now = focusOf(character);
    const most = maxFocusOf(character);
    return now >= most ? null : Math.min(most, now + FOCUS_PER_STEP);
};

/**
 * Resistance and vulnerability, read off what a creature *is*.
 *
 * The roster already says these things — `Fire Immunity`, `Cold Immunity`, `Magic Resistance`,
 * `Magic Vulnerability` — in `specialAbilities`, where nothing has ever read them. So this
 * is not a new data model; it is a use for one that was already written.
 *
 * ## Immunity is downgraded to resistance, on purpose
 *
 * A fire-immune monster is the spec-check wall the charter forbids: the party either brought
 * frost or they did not, and no amount of cleverness substitutes. Halved damage keeps the
 * answer *worse*, which is a problem to solve rather than a door to fail at. The roster may go
 * on saying "immunity" — it is describing the creature, and this decides what that costs you.
 */
export const RESISTED = 0.5;
export const VULNERABLE = 2;

const ELEMENT_WORDS: Record<Element, RegExp> = {
    fire: /fire|flame|heat|burn/i,
    frost: /cold|frost|ice|winter/i,
    lightning: /lightning|shock|storm|electric/i,
    acid: /acid|corros/i,
    poison: /poison|venom|toxic|disease/i,
    force: /force|kinetic|physical damage/i,
    radiant: /radiant|holy|light|divine/i,
    shadow: /shadow|dark|necro|void/i,
    arcane: /magic|arcane|spell/i
};

export const elementMultiplier = (
    defender: Character,
    element: Element,
    items: Item[] = []
): number => {
    const word = ELEMENT_WORDS[element];
    let multiplier = 1;

    (defender.race?.specialAbilities ?? []).forEach(trait => {
        if (!word.test(trait)) return;
        if (/vulnerab|weakness/i.test(trait)) multiplier = VULNERABLE;
        /*
         * `absor`, not `absorb`: the roster’s word is `Lightning Absorption`, which does
         * not contain `absorb` — it contains `absorpt`. One elemental sponge in the whole
         * catalogue was quietly taking full damage from the one thing it is named for.
         * Found while counting how much of `specialAbilities` anything reads.
         */
        else if (/resist|immun|absor|proof/i.test(trait)) multiplier = RESISTED;
    });

    /*
     * And what they are wearing.
     *
     * A salamander band resists fire the same amount a fire-immune creature does, because
     * there is one answer to "is this resisted" and it is halved. Gear cannot make a
     * resisted target vulnerable or a vulnerable one safe — it only ever reaches the same
     * floor, so stacking a ring on a trait buys nothing and nobody has to reason about it.
     */
    if (multiplier === 1 && gearResists(defender, element, items)) {
        multiplier = RESISTED;
    }

    return multiplier;
};

/**
 * The ceiling on anything added to a save.
 *
 * Wards stack and gear stacks, and two charter lines meet at the top of that pile: a save that
 * cannot fail is a spec-check wall from the casting side, and one that cannot succeed is a hard
 * fail from the defending side. Both sides roll a d100, so a static advantage of a hundred
 * settles the outcome before the dice are thrown. Capping the modifiers keeps a real chance in
 * both directions on every roll.
 *
 * Applied to the *modifiers* rather than to the totals, because the totals are computed inside
 * `performEnhancedSkillCheck` and reaching in there to clamp them would mean two systems
 * deciding one number.
 */
export const MAX_SAVE_BONUS = 40;

export const cappedSaveBonus = (bonus: number): number =>
    Math.max(-MAX_SAVE_BONUS, Math.min(MAX_SAVE_BONUS, bonus));

/** Who a payload landed on, and what it did to them. */
export interface PayloadOutcome {
    payload: Payload;
    save: Save | null;
    /** The opposed check. Absent when the payload allows no save at all. */
    check?: EnhancedSkillCheckResult;
    /** True when the target got out of the way, wholly or partly. */
    saved: boolean;
    targetId: string;
    targetName: string;
    damage: number;
    healed: number;
    /** A condition, boon or ward that landed. */
    applied?: string;
    /**
     * Cells this target should be moved, and which way.
     *
     * Recorded rather than performed, because `castSpell` has a `Character` and moving
     * somebody needs a `MapEntity` and a grid — which only the caller has. This was the
     * gap that made `shift` a payload that reported success and moved nobody.
     */
    shift?: { cells: number; away: boolean };
    /** Whether resistance or vulnerability touched the number. */
    multiplier: number;
    downed: boolean;
    description: string;
}

export interface CastResult {
    /** False when nothing happened. Nothing is spent and no turn is lost. */
    ok: boolean;
    /** Why not, in the words to show the player. */
    refusal?: string;
    focusSpent: number;
    outcomes: PayloadOutcome[];
    /** Lines for the play log, in order. */
    entries: string[];
    /**
     * Ground the spell left behind, to be laid over the cells it covered.
     *
     * Reported rather than performed, for the reason `shift` is: laying terrain needs a
     * map and this function has only characters. The cell is missing from each patch
     * because the caller is the one that knows which cells the shape covered — and it
     * must be the *same* list the payloads resolved against, or the fire would be
     * somewhere other than the blast.
     */
    laid?: Array<{
        element: Element;
        dice: string;
        rounds: number;
        name: string;
        fuel?: boolean;
        blocks?: boolean;
    }>;
}

/**
 * Somebody the shape covers, and whose side they are on.
 *
 * The side is carried because **friendly fire is real**: an area spell covers cells, and the
 * party stands on cells. A fireball that politely avoided your own people would be a spell
 * with no decision in it. A kindness still goes only to your own — see `Areas.reaches`.
 */
export interface CastTarget {
    character: Character;
    friendly: boolean;
    /** True for the caster themselves, who a burst of their own does not catch. */
    self?: boolean;
}

export interface CastOptions {
    caster: Character;
    spell: Spell;
    /** Everyone the shape covers. */
    targets: CastTarget[];
    items: Item[];
    rollFn?: () => number;
    checkRollFn?: () => number;
    /** How hard it hurts beside what its dice say, and the most it takes from one of them: the live world's (`LiveCombat.ts`). */
    force?: number;
    most?: (target: Character) => number;
}

const refuse = (reason: string): CastResult =>
    ({ ok: false, refusal: reason, focusSpent: 0, outcomes: [], entries: [] });

/**
 * What was rolled against it, named.
 *
 * A roll the player cannot see is the hidden stat the charter forbids, and a save is the one
 * roll in a cast they have no other way to infer: damage arriving halved looks identical to a
 * weaker spell. Armour is called *armour* rather than *dexterity* even though the check is the
 * same one an attack runs — armour is the thing the player chose, and it is what they will
 * change if they do not like the answer.
 */
const nameSave = (save: Save | null): string => {
    if (!save) return '';
    return save.armour ? ' (armour)' : ` (${save.attribute} save)`;
};

/**
 * Whether this character could cast this spell right now, and why not.
 *
 * Separate from `castSpell` because the *button* needs the answer before the player commits.
 * A greyed-out control with no explanation reads as broken — which is precisely how the
 * dungeon exit was reported — so every refusal here is a sentence, not a boolean.
 */
export const refusalFor = (caster: Character, spell: Spell): string | null => {
    if (isDowned(caster)) return `${caster.name} is down.`;
    if (focusOf(caster) < spell.focus) {
        return `${spell.name} needs ${spell.focus} focus; ${caster.name} has ${focusOf(caster)}.`;
    }
    return null;
};

/**
 * Resolve one cast against everything it covers.
 *
 * **Mutates the targets' health**, exactly as `resolveAttack` does, and leaves persistence to
 * the caller. Focus is *not* deducted here for the same reason: the caller owns the character
 * record it is going to save.
 */
export const castSpell = ({
    caster,
    spell,
    targets,
    items,
    rollFn = Math.random,
    checkRollFn,
    force = 1,
    most
}: CastOptions): CastResult => {
    const refusal = refusalFor(caster, spell);
    if (refusal) return refuse(refusal);

    /*
     * What the spell does to the floor, decided once for the whole cast.
     *
     * Every other payload is asked of each target in turn. Ground is asked of nobody:
     * it is one patch of burning floor however many people are standing on it, and
     * resolving it per target would lay the same fire four times.
     */
    const laid = spell.payloads.filter((payload): payload is Payload & { kind: 'ground' } =>
        payload.kind === 'ground');

    /*
     * A wall of flame is cast at ground, and empty ground is the point of it.
     *
     * The refusal that used to be here — *nothing there to cast it on* — is right for a
     * spell that acts on people and wrong for one that acts on the floor. Denying a
     * corridor before anything walks down it is the whole tactic.
     */
    if (targets.length === 0 && laid.length === 0) {
        return refuse('Nothing there to cast it on.');
    }

    const outcomes: PayloadOutcome[] = [];
    const entries: string[] = [];

    targets.forEach(({ character, friendly, self }) => {
        spell.payloads.forEach(payload => {
            /* Already handled above, for the whole cast rather than per person. */
            if (payload.kind === 'ground') return;

            /*
             * Who a payload reaches is decided per payload, not per spell.
             *
             * `Concussion` damages and shoves everything around the caster, the party
             * included; `Bless` in the same burst goes to the party alone. A spell may carry
             * both kinds at once, so the question has to be asked of each.
             */
            const kindness = isKindness(payload);
            if (!reaches(kindness, friendly)) return;

            /* A burst comes off the caster rather than landing on them. */
            if (self && !catchesCaster(kindness, spell.shape.kind)) return;

            outcomes.push(resolvePayload({
                caster, spell, payload, target: character, items, rollFn, checkRollFn, force, most
            }));
        });
    });

    /*
     * A cast that covered nobody it could affect is still a cast.
     *
     * It costs the focus and the action: aiming a fireball at an empty corridor is a mistake
     * the player made, not an input the game should quietly decline to accept. Refusing here
     * would also make an area spell a free way to check whether anything is standing there.
     */
    /*
     * Everything the payload said, not most of it.
     *
     * This was four fields named one at a time and it silently dropped `fuel` and
     * `blocks` the moment they existed — a flask of oil laid a patch of fire that burnt
     * immediately, and a wall of ice stopped nobody. Spreading the payload and
     * overriding the one field that differs is the shape that cannot rot: a new flag on
     * a ground payload now arrives without anybody having to remember this line.
     */
    const leaving = laid.map(({ kind, save, ...rest }) => {
        void kind;
        void save;
        return { ...rest, name: spell.name };
    });

    if (outcomes.length === 0) {
        return {
            ok: true,
            focusSpent: spell.focus,
            outcomes: [],
            laid: leaving,
            entries: [`${caster.name} casts ${spell.name}.`
                + (leaving.length > 0
                    ? ' The ground is left burning.'
                    : ' Nothing is caught in it.')]
        };
    }

    entries.push(`${caster.name} casts ${spell.name}.`);
    outcomes.forEach(outcome => entries.push(outcome.description));
    if (leaving.length > 0) entries.push('The ground is left burning.');

    return { ok: true, focusSpent: spell.focus, outcomes, laid: leaving, entries };
};

const resolvePayload = ({
    caster, spell, payload, target, items, rollFn, checkRollFn, force, most
}: {
    caster: Character;
    spell: Spell;
    payload: Payload;
    target: Character;
    items: Item[];
    rollFn: () => number;
    checkRollFn?: () => number;
    force: number;
    most?: (target: Character) => number;
}): PayloadOutcome => {
    const save = isKindness(payload) ? null : saveFor(payload, spell);

    /*
     * A kindness needs no check at all.
     *
     * It could be given one — a healing spell that sometimes fizzles — and it should not be.
     * The charter's rule against gold buying survival has a sibling: the party's own means of
     * recovering must be reliable, or the correct play becomes hoarding and never risking.
     */
    const check = save
        ? performEnhancedSkillCheck({
            type: SkillCheckType.COMBAT,
            checker: createEnhancedCharacterParticipant(
                caster,
                castingAttribute(spell),
                spell.skillId,
                /*
                 * A circlet of the adept makes a better caster, and a ring of giant
                 * strength does not. The bonus is read for *the attribute this cast uses*,
                 * which is the whole of the rule — gear that helps with something else is
                 * simply not consulted.
                 */
                gearAttributeBonus(caster, castingAttribute(spell), items),
                /* A spell cast at power is harder to resist — see `magic/utils/Power.ts`. */
                (spell.power ?? 0) * POWER_RESIST_STEP,
                items
            ),
            opposer: createEnhancedCharacterParticipant(
                target,
                save.attribute,
                save.skillId,
                /*
                 * Armour is the equipment bonus **only** on the armour path.
                 *
                 * This is the one line that keeps the rule. A dexterity save against a
                 * fireball gets no armour, which is the honest and interesting half of it:
                 * getting out from under an area is a dexterity problem, and plate makes you
                 * worse at it. Armour is a choice, not a number that only goes up.
                 */
                save.armour ? calculateArmorBonus(target, items) : 0,
                /*
                 * Wards, capped.
                 *
                 * A ward against fire does nothing about a web, so the element is asked for —
                 * and the total is clamped, because a save that cannot fail is a spec-check
                 * wall from the casting side and one that cannot succeed is a hard fail from
                 * the defending side. Both sides roll a d100, so a hundred points of static
                 * advantage would settle it before the dice were thrown.
                 */
                cappedSaveBonus(
                    wardAgainst(
                        target, payload.kind === 'damage' ? payload.element : undefined
                    )
                    // And whatever they are wearing that helps them shrug this off.
                    + gearSaveBonus(target, save.attribute, items)
                    /*
                     * And what they are.
                     *
                     * `Magic Resistance`, `Undead Immunity`, `Construct Immunity` — and,
                     * for one entry in the roster, `Magic Vulnerability`, which runs
                     * the other way. The same clamp covers all of it, so a golem in a
                     * warded circle is still a target rather than a wall.
                     *
                     * Alongside `elementMultiplier`, which reads the same field for
                     * resistance to an element. The two do different jobs: this decides
                     * whether the spell catches them at all, that decides what it costs
                     * them when it does.
                     */
                    + traitsOf(target).wards
                ),
                items
            ),
            character: caster,
            description: `${caster.name} casts ${spell.name} at ${target.name}`,
            rollFn: checkRollFn
        })
        : undefined;

    const landed = !check || check.success;
    const saved = Boolean(check) && !check!.success;

    const base = {
        payload,
        save,
        check,
        saved,
        targetId: target.id,
        targetName: target.name,
        multiplier: 1,
        downed: false
    };

    switch (payload.kind) {
        case 'damage': {
            /*
             * A save that buys nothing means nothing happens. A save that buys half still
             * lands — which is the difference between an aimed bolt (dodge it or wear it) and
             * an area (there is no getting fully clear of a room-sized fire).
             */
            if (saved && save?.onSuccess === 'none') {
                return {
                    ...base, damage: 0, healed: 0,
                    description: `${target.name} avoids ${spell.name}${nameSave(save)}.`
                };
            }

            const multiplier = elementMultiplier(target, payload.element, items);
            const rolled = rollDamage(payload.dice, rollFn, 1);

            // A decisive cast hurts more, on the same scale a decisive blow does.
            const margin = check
                ? Math.floor(Math.max(0, check.margin) / COMBAT.MARGIN_PER_BONUS_DAMAGE)
                : 0;

            const halved = saved ? 0.5 : 1;
            const raw = Math.max(1, Math.round((rolled + margin) * multiplier * halved));

            /*
             * Armour subtracts again, and only on the armour path.
             *
             * The same two-stage defence an attack gets: harder to land, and less of it when
             * it does. A fireball ignores both stages.
             */
            const armour = save?.armour ? calculateArmorBonus(target, items) : 0;
            /*
             * The same floor a sword stops at — see `damageFloor`.
             *
             * This matters more here than it does for weapons. An at-will spell exists so
             * that a caster who has spent their focus still has a turn, and against plate
             * a flat floor of 1 made that turn worth 1.11 damage on average: close enough
             * to not having a turn at all.
             */
            const full = Math.max(damageFloor(raw), raw - armour) * force;
            const applied = Math.max(1, Math.round(Math.min(full, most?.(target) ?? full)));

            target.currentHealth = Math.max(0, target.currentHealth - applied);

            const note = multiplier === RESISTED ? ' It shrugs off most of it.'
                : multiplier === VULNERABLE ? ' It is badly hurt by that.'
                    : '';

            return {
                ...base,
                multiplier,
                damage: applied,
                healed: 0,
                downed: isDowned(target),
                description: `${spell.name} hits ${target.name} for ${applied}`
                    + `${saved ? ' — half, they got partly clear' : ''}`
                    + `${nameSave(save)}.${note}`
            };
        }

        case 'healing': {
            const rolled = rollDamage(payload.dice, rollFn, 1);
            const before = target.currentHealth;
            target.currentHealth = Math.min(target.maxHealth, target.currentHealth + rolled);
            const healed = target.currentHealth - before;
            /*
             * Any healing closes a wound that bleeds, as the condition itself says. And whoever is
             * brought to their feet by it leaves behind what put them there, as with `reviveCharacter`:
             * else a poison takes the few points back within seconds.
             */
            if (healed > 0) cleanse(target, before <= 0 ? undefined : ['bleeding']);

            return {
                ...base,
                damage: 0,
                healed,
                description: healed > 0
                    ? `${target.name} recovers ${healed}.`
                    : `${target.name} is already whole.`
            };
        }

        case 'condition': {
            if (!landed) {
                return {
                    ...base, damage: 0, healed: 0,
                    description: `${target.name} shrugs off ${payload.conditionId}`
                        + `${nameSave(save)}.`
                };
            }

            /*
             * `shorter` halves the duration rather than negating it — a strong character
             * shrugs out of a web early instead of being unaffected by webs.
             */
            const rounds = saved && save?.onSuccess === 'shorter'
                ? Math.max(1, Math.floor(payload.rounds / 2))
                : payload.rounds;

            /*
             * A spell may name a condition that no longer exists.
             *
             * Conditions are editable assets, so a player can delete one a spell refers to.
             * The spell then applies something with the id as its name and no effect, which
             * is visibly odd and harmless — far better than a cast that throws in the middle
             * of a fight because a catalogue entry went missing.
             */
            const definition = conditionById(payload.conditionId);
            const outcome = applyCondition(target, {
                id: payload.conditionId,
                name: definition?.name ?? payload.conditionId,
                rounds
            });

            return {
                ...base,
                damage: 0,
                healed: 0,
                applied: outcome.applied ? payload.conditionId : undefined,
                description: outcome.reason
            };
        }

        case 'boon': {
            if (!landed) {
                return {
                    ...base, damage: 0, healed: 0,
                    description: `${target.name} resists it${nameSave(save)}.`
                };
            }

            /*
             * A boon **is** a condition, carried inline.
             *
             * `+2 charisma for five rounds` is a thing that happened rather than a kind of
             * thing, so it has no catalogue entry to look up — see `ActiveCondition.effect`.
             * Routing it through the same machinery means one tick, one display, one set of
             * rules about replacing rather than stacking.
             */
            const sign = payload.amount >= 0 ? '+' : '';
            const outcome = applyCondition(target, {
                id: `boon:${payload.attribute}`,
                name: `${sign}${payload.amount} ${payload.attribute}`,
                rounds: payload.rounds,
                effect: {
                    attributes: { [payload.attribute]: payload.amount },
                    boon: payload.amount >= 0
                }
            });

            return {
                ...base,
                damage: 0,
                healed: 0,
                applied: outcome.applied ? `${payload.attribute}${sign}${payload.amount}` : undefined,
                description: outcome.reason
            };
        }

        case 'ward': {
            const amount = cappedSaveBonus(payload.amount);
            const outcome = applyCondition(target, {
                id: `ward:${payload.against ?? 'all'}`,
                name: payload.against && payload.against !== 'all'
                    ? `warded against ${payload.against}`
                    : 'warded',
                rounds: payload.rounds,
                effect: { saveBonus: amount, against: payload.against, boon: true }
            });

            return {
                ...base,
                damage: 0,
                healed: 0,
                applied: outcome.applied ? `ward+${amount}` : undefined,
                description: outcome.reason
            };
        }

        case 'shift':
            if (!landed) {
                return {
                    ...base, damage: 0, healed: 0,
                    description: `${target.name} braces and does not move${nameSave(save)}.`
                };
            }
            return {
                ...base,
                damage: 0,
                healed: 0,
                applied: 'shift',
                shift: { cells: payload.cells, away: payload.away },
                description: `${target.name} is ${payload.away ? 'driven back' : 'dragged in'}.`
            };

        case 'light':
            return {
                ...base,
                damage: 0,
                healed: 0,
                applied: 'light',
                description: 'The dark gives ground.'
            };

        /*
         * Never reached: `castSpell` pulls ground payloads out before this runs.
         *
         * Kept so the switch stays exhaustive — an exhaustive switch is what tells the
         * next person who adds an effect kind every place they have to think about, and
         * losing that to save six lines would be a bad trade.
         */
        case 'ground':
            return {
                ...base, damage: 0, healed: 0,
                description: `${spell.name} settles over the ground.`
            };

        case 'cleanse': {
            /*
             * The other half of conditions, and it was missing.
             *
             * Every condition declares a `cure` — *an antidote ends it immediately*,
             * *warmth ends it sooner* — and until now that sentence was a promise nothing
             * kept: the only way out of anything was waiting for the counter, or a night’s
             * sleep. A payload that lifts conditions is what turns those words into a thing
             * a player can do, and it is what an antidote potion has to be made of.
             */
            const lifted = cleanse(target, payload.conditionIds);

            return {
                ...base,
                damage: 0,
                healed: 0,
                applied: lifted.length > 0 ? lifted.join(', ') : undefined,
                description: lifted.length > 0
                    ? `${target.name} is rid of ${lifted.join(' and ')}.`
                    : `${target.name} has nothing to shake off.`
            };
        }
    }
};

/**
 * Which attribute carries a school.
 *
 * Study and mixing are `knowledge`; a sworn oath is `intuition`. Not a new idea — it is the
 * attribute each school's skill is already keyed to in `SKILLS`, except that religion is
 * knowledge there, and a prayer answered because you *know a lot about* gods reads wrong.
 */
const castingAttribute = (spell: Spell): keyof Character['attributes'] =>
    spell.skillId === 'religion' ? 'intuition' : 'knowledge';
