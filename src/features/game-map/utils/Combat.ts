/**
 * Combat resolution.
 *
 * The hard part already existed: `SkillCheckSystem` does opposed d100 with skill levels,
 * equipment, situational modifiers, encumbrance and skill progression. What was missing was
 * everything *after* the roll — nothing in the codebase ever wrote `currentHealth`.
 *
 * Two things this closes:
 *
 * 1. **Real equipment bonuses.** The old GameMap passed hardcoded literals (`3` weapon,
 *    `2` armor). `calculateWeaponBonus` / `calculateArmorBonus` read actual equipped items,
 *    closing the TODO recorded in docs/Skill-System.md.
 * 2. **Soft-setback death (ADR-009 + charter).** A character reduced to 0 HP is *downed*,
 *    never deleted. With a solo start, one member falling is the whole party falling, so
 *    this cannot be a stub.
 */

import { Character } from '../../character-builder/types/Character';
import {
    createEnhancedCombatCheck,
    performEnhancedSkillCheck,
    EnhancedSkillCheckResult
} from '../../character-builder/utils/SkillCheckSystem';
import { Item } from '../../items/types/Item';
import { rollDamage } from './Dice';
import { gearAttributeBonus } from '../../magic/utils/Gear';
import { clearConditions, applyCondition } from '../../magic/utils/Conditions';
import { elementMultiplier } from '../../magic/utils/Casting';
import { Element } from '../../magic/types/Spell';
import { conditionById } from '../../magic/data/Conditions';
import { traitsOf } from '../../character-builder/utils/Abilities';
import { handsOf, shootsNow } from '../../character-builder/utils/Hands';
import { ammunitionEffect } from '../../items/utils/Ammunition';
import { attackSkillOf, MELEE_REACH } from './Reach';
import { isBow } from '../../items/utils/RangedWeapons';

export const COMBAT = {
    /** Damage dealt with no weapon equipped. */
    UNARMED_DAMAGE: '1d2',
    /** A connecting hit always hurts at least this much, however good the armour. */
    MINIMUM_DAMAGE_ON_HIT: 1,
    /**
     * And at least this share of what the blow was *worth*.
     *
     * Armour subtracts flat, which is a fine model until the subtraction is larger than
     * the die. Measured across 40,000 rolls against plate and a shield (armour 11): at
     * the dice alone, a dagger, a shortsword, a longsword, a battleaxe, a greatsword and
     * a fire bolt **all averaged exactly 1.00** — the die was entirely inside the
     * subtraction, so the weapon in your hands had stopped existing.
     *
     * Through the whole resolver it was less absolute and still bad: bonus damage from a
     * decisive margin lifted the band to 1.03 for a dagger and 2.08 for a greatsword. A
     * greatsword against a shield wall was worth **one extra point of damage** than a
     * knife, which is not a choice anybody would notice making.
     *
     * Two charter lines meet there. The obvious one is that a decision stopped being a
     * decision. The quieter one is that armour is bought with gold, and gold that makes
     * you nearly unhittable is gold buying survival.
     *
     * A quarter rather than a third, measured: a quarter takes that same band to 1.90
     * and 3.34 — the greatsword is worth a knife and a half again — while still letting
     * plate cut a greatsword from 11.54 to 4.22, so armour remains the best purchase in
     * the game. A third barely moved the ordering further and cost armour a fifth of its
     * value.
     */
    MINIMUM_DAMAGE_SHARE: 0.25,
    /** Margin of success per extra point of damage. */
    MARGIN_PER_BONUS_DAMAGE: 10,
    /**
     * The margin that makes a blow decisive enough to leave something behind.
     *
     * Measured rather than picked. The first version reused
     * `MARGIN_PER_BONUS_DAMAGE` — ten, the threshold for a point of bonus damage — on
     * the reasoning that a decisive hit is a decisive hit. Simulating six thousand
     * exchanges said that landed on **83% of hits**, so a giant rat envenomed almost
     * everything it bit and six rounds of poison were on the board for the price of one
     * swing. Fifty lands on **27%**, about one hit in four, which is an occasional
     * nasty surprise rather than a tax.
     *
     * Both sides roll a d100, so fifty points of margin is genuinely lopsided: the
     * number means what the name says.
     */
    DECISIVE_MARGIN: 50,
    /**
     * What it is worth to have something between you and a friend.
     *
     * Asked for as *+2 on attack (maybe?)*, and the *maybe* is the honest part: this game
     * does not roll a d20. Both sides of an attack roll a **d100** — see
     * `DECISIVE_MARGIN` above, which is fifty because fifty points of margin on that
     * scale is what the word lopsided means. A literal +2 here would be two percentage
     * points, which is a rule nobody would ever feel and therefore not a rule.
     *
     * Ten is +2 translated rather than copied: on a d20 a +2 moves a coin-flip to 60/40,
     * and on a d100 so does ten. It also lands exactly on `Pack Hunting`, which is the
     * right relationship — what a pack of goblins gets for free, a party gets for
     * manoeuvring.
     */
    FLANKING_BONUS: 10
} as const;

/** Cells covered before a blow counts as a charge rather than a step. */
export const CHARGE_CELLS = 2;

const findItem = (items: Item[], itemId?: string): Item | undefined =>
    itemId ? items.find(item => item.id === itemId) : undefined;

/** The item a character attacks with, if any: the one that is drawn, where they wear a bow and a blade. */
export const getEquippedWeapon = (character: Character, items: Item[]): Item | undefined => {
    const { main, off } = handsOf(character);
    for (const id of [main, off]) {
        const item = findItem(items, id);
        if (item?.category === 'Weapon') return item;
    }
    return undefined;
};

/**
 * What is in the quiver, if anything is.
 *
 * Its own slot, so this is one lookup rather than a search: ammunition is worn, never spent,
 * and the whole of what it does depends on whether it matches what is in the hand. See
 * `items/utils/Ammunition.ts`.
 */
export const getEquippedAmmunition = (
    character: Character,
    items: Item[]
): Item | undefined => findItem(items, character.equipment?.ammunition);

/**
 * What the quiver is worth against what is in the hand.
 *
 * `null` for the two cases that look the same from here and are not: nothing equipped, and
 * something equipped that does not fit. The caller distinguishes them where it matters —
 * *those broadheads do nothing for a crossbow* is worth saying out loud, and a silent zero
 * would be indistinguishable from the rule not existing.
 */
export const ammunitionFor = (
    character: Character,
    items: Item[]
): ReturnType<typeof ammunitionEffect> => {
    const quiver = getEquippedAmmunition(character, items);
    if (!quiver) return null;
    return ammunitionEffect(quiver, getEquippedWeapon(character, items));
};

/** A creature's own attack, by how big it is. */
const NATURAL_BY_SIZE: Record<string, string> = {
    tiny: '1d3',
    small: '1d4',
    medium: '1d6',
    large: '1d8',
    huge: '2d6',
    gargantuan: '3d6'
};

/**
 * What a monster with nothing in its hands hits for: claws, teeth, a slam, a sting.
 *
 * Monsters stopped being handed a player's starting kit (`armMonster` in `Spawning.ts`), so
 * most of them now carry nothing — and an empty hand is `UNARMED_DAMAGE`, a 1d2 punch, which is
 * right for a person and wrong for a cave bear. So a creature's body is its weapon, sized by the
 * creature. A swarm is many small bites rather than one big one, so it hits like something small
 * whatever its size. Never for a player or a companion: an empty-handed person punches.
 */
export const naturalAttackOf = (character: Character): string | undefined => {
    if (character.controlType !== 'monster') return undefined;
    if (character.race?.category === 'Swarms') return NATURAL_BY_SIZE.small;
    return NATURAL_BY_SIZE[character.race?.size ?? 'medium'] ?? NATURAL_BY_SIZE.medium;
};

/** The damage roll a character attacks with: the weapon, the creature's body, or a fist. */
export const attackDamageOf = (character: Character, items: Item[]): string =>
    getEquippedWeapon(character, items)?.damage
    ?? naturalAttackOf(character)
    ?? COMBAT.UNARMED_DAMAGE;

/**
 * Attack bonus from equipment, replacing the old hardcoded `3`.
 * Derived from the weapon's average damage so heavier weapons are easier to land meaningfully.
 * A monster's own attack counts as its weapon here, as it does for damage.
 */
export const calculateWeaponBonus = (character: Character, items: Item[]): number => {
    const weapon = getEquippedWeapon(character, items);
    const strength = gearAttributeBonus(character, 'strength', items);
    const natural = weapon ? undefined : naturalAttackOf(character);
    if (natural) return Math.max(0, Math.floor(rollDamageAverage(natural)) - 1) + strength;
    if (!weapon?.damage) return strength;
    // A 1d4 dagger gives +1, a 2d6 greatsword +3.
    /*
     * Plus whatever a ring is lending.
     *
     * This is where *a ring of giant strength gives +5 strength* becomes something a player
     * can feel: it lands on the swing, through the same number the weapon contributes to.
     * Counted here rather than added to `attributes` for the reason injuries and conditions
     * are — a bonus written into the record has to be un-written exactly when the ring comes
     * off, and three systems now stack this way without leaving a residue.
     */
    return Math.max(0, Math.floor(rollDamageAverage(weapon.damage)) - 1) + strength;
};

/** Average of a damage string, without rolling. Kept local to avoid exporting a half-API. */
const rollDamageAverage = (notation: string): number => {
    // Deterministic "roll" at the mean of each die.
    return rollDamage(notation, () => 0.5, 0);
};

/**
 * Defence bonus from equipped armour, replacing the old hardcoded `2`.
 * Sums `armorValue` across every equipped item that has one.
 */
export const calculateArmorBonus = (character: Character, items: Item[]): number => {
    /* A bow takes both hands, and a shield on the back stops nothing. */
    const onBack = shootsNow(character) ? character.equipment.off_hand : undefined;
    const equippedIds = Object.entries(character.equipment ?? {})
        .filter(([slot, id]) => id && !(slot === 'off_hand' && id === onBack)).map(([, id]) => id as string);
    return equippedIds.reduce((total, itemId) => {
        const item = findItem(items, itemId);
        return total + (item?.armorValue ?? 0);
    }, 0);
};

/**
 * The least a blow can be reduced to, given what it rolled.
 *
 * One function so that armour, a creature’s hide and a spell’s armour path all stop at
 * the same place — three callers, one floor. Rounded **up**, so a small die never floors
 * to the flat minimum by arithmetic: `ceil` is what makes a 1d6 differ from a 1d4 under
 * heavy plate, and telling them apart is the whole point.
 */
export const damageFloor = (rawDamage: number): number => Math.max(
    COMBAT.MINIMUM_DAMAGE_ON_HIT,
    Math.ceil(rawDamage * COMBAT.MINIMUM_DAMAGE_SHARE)
);

export interface AttackResult {
    hit: boolean;
    /** The underlying opposed check, including skill progression. */
    check: EnhancedSkillCheckResult;
    /** Damage actually applied after armour. 0 on a miss. */
    damage: number;
    /** Damage before armour mitigation. */
    rawDamage: number;
    armorAbsorbed: number;
    /** Damage stopped by hide, scales or bark rather than by worn armour. */
    hideAbsorbed: number;
    /** Health the attacker took back out of the blow. */
    drained: number;
    /** A condition the blow left behind, by name, if any. */
    afflicted?: string;
    /**
     * The defender is owed a swing back.
     *
     * Reported rather than resolved, and the reason is the same one `shift` and `ground`
     * have: resolving it here would mean `resolveAttack` calling itself, and a riposte
     * that could riposte a riposte is a loop with a fight inside it. The caller runs one
     * counter-blow and does not ask again.
     */
    riposte?: boolean;
    defenderHealthBefore: number;
    defenderHealthAfter: number;
    /** True when this attack reduced the defender to 0. */
    defenderDowned: boolean;
    /** The target was caught between the attacker and a friend — see `flankedFrom`. */
    flanked: boolean;
    weaponName: string;
    description: string;
}

export interface AttackOptions {
    attacker: Character;
    defender: Character;
    items: Item[];
    /**
     * Randomness for the **damage** die. Defaults to Math.random.
     *
     * Deliberately separate from `checkRollFn`: a test usually wants to fix one and vary
     * the other — "given a hit, how much damage" and "given this damage, does it land" are
     * different questions.
     */
    rollFn?: () => number;
    /**
     * Randomness for the **hit check**. Defaults to Math.random.
     *
     * Without this the check reached for `Math.random` directly, so an attack could only be
     * made deterministic by mocking the global — and a caller passing `rollFn` and expecting
     * a predictable outcome got a flaky one instead.
     */
    checkRollFn?: () => number;
    /**
     * How many of the attacker’s allies are already engaged with this defender.
     *
     * Passed in rather than worked out here: `resolveAttack` has two characters and no
     * map, and giving it one would mean every caller — including every test — building
     * a grid to swing a sword. The callers that know positions count the neighbours.
     *
     * Absent means none, which is the honest default for a caller that cannot tell.
     */
    alliesEngaged?: number;
    /**
     * The target is caught between the attacker and one of their friends.
     *
     * A separate question from `alliesEngaged`, not a stronger form of it: that one asks
     * *how many of us are on it*, this one asks *is it between us*. Passed in for the
     * same reason — the geometry lives with the map, and `flankedFrom` answers it.
     */
    flanked?: boolean;
    /**
     * Cells the attacker covered before swinging.
     *
     * The whole of what `Charge Attack`, `Pounce`, `Rampage` and `Diving Attack` need to
     * know, and the one fact an attack has never had: movement and the swing that
     * followed it did not know about each other. Passed in for the reason
     * `alliesEngaged` is — this function has two characters and no turn.
     */
    movedCells?: number;
    /**
     * Cells between the two of them, which decides whether a thrown dagger is a throw or a
     * stab — see `attackSkillOf`. Absent means adjacent, for the same reason as above.
     */
    distance?: number;
    /**
     * The defender spent their action bracing — `BRACE_ARMOUR` more armour against this blow,
     * both to be hit and in what gets through (`docs/Combat-Experience.md`, 7c).
     */
    braced?: boolean;
    /**
     * Armour the defender has from where they are rather than what they wear: a Militia member
     * defending their base (`bases/utils/Defenders.militiaArmour`). Added as bracing is.
     */
    extraArmour?: number;
    /**
     * In the live world a blade that reached somebody has hit them: the player saw it. So a roll
     * that would have missed glances instead, for this share of the weapon's damage — skill and
     * luck still tell, and a blow that landed on the screen is never nothing. Absent, a miss is
     * a miss, as it is with turns.
     */
    glancing?: number;
    /** How hard the blow is, beside an ordinary one: a heavy swing, one from behind, the live world's pace. */
    force?: number;
}

/** What a shot is worth at somebody who stands next to whoever shoots: no room to draw, and none to aim. */
export const BOW_UP_CLOSE = 0.5;

/** What bracing adds to armour — see `AttackOptions.braced`. */
export const BRACE_ARMOUR = 2;

/**
 * Resolve one attack, applying damage to the defender.
 *
 * Mutates `defender.currentHealth` — the caller is responsible for persisting it.
 */
export const resolveAttack = ({
    attacker,
    defender,
    items,
    rollFn = Math.random,
    checkRollFn,
    alliesEngaged = 0,
    flanked = false,
    movedCells = 0,
    distance,
    braced = false,
    extraArmour = 0,
    glancing = 0,
    force = 1
}: AttackOptions): AttackResult => {
    const weapon = getEquippedWeapon(attacker, items);
    const weaponBonus = calculateWeaponBonus(attacker, items);
    const armorBonus = calculateArmorBonus(defender, items) + (braced ? BRACE_ARMOUR : 0) + Math.max(0, extraArmour);

    /*
     * What the two of them *are*, as opposed to what they are carrying.
     *
     * Both sides, because the roster belongs to both sides: a dwarf’s `Night Vision`
     * finds a doldrum lynx by the same rule the lynx’s `Heat Blur` hides it.
     */
    const mine = traitsOf(attacker);
    const theirs = traitsOf(defender);

    /*
     * Pinned between two of them is worse than facing one.
     *
     * The whole of `Pack Hunting`, `Swarm` and `Shield Wall`, and the reason a goblin is
     * frightening in sixes and a joke alone. It needs an ally *already engaged* rather
     * than merely present, so the answer to it is positioning — which is a decision, and
     * the charter would rather the player had one of those than a bigger number.
     */
    /*
     * And being surrounded is worse again than being outnumbered.
     *
     * The two stack, and that is the point rather than an oversight: a pack that also
     * gets round behind you is doing the thing its trait is *about*, and the answer to
     * both is the same answer — a wall at your back, a doorway, a corner.
     */
    const flanking = (alliesEngaged > 0 ? mine.packHunting : 0)
        + (flanked ? COMBAT.FLANKING_BONUS : 0);

    /*
     * And senses answer elusiveness, rather than the other way round.
     *
     * A blur is a problem for eyes. Something that hunts by smell or echo is unbothered,
     * so keen senses cancel it outright instead of shaving a few points off — a hard
     * counter is fine here because it is *the party’s* to hold as often as the
     * monster’s, and a partial one would be invisible in the noise of a d100.
     */
    const hidden = mine.keenSenses ? 0 : theirs.elusive;

    const check = performEnhancedSkillCheck({
        ...createEnhancedCombatCheck(
            attacker, defender, weaponBonus, armorBonus, items,
            { attacker: flanking, defender: hidden },
            // A bow is Dexterity and `ranged_weapons`; a sword is Strength and `melee_weapons`.
            attackSkillOf(weapon, distance)
        ),
        character: attacker,
        rollFn: checkRollFn
    });

    const healthBefore = defender.currentHealth;

    const glances = !check.success && glancing > 0;

    if (!check.success && !glances) {
        /*
         * A parry is not a defence — it is the opening a defence buys.
         *
         * Reported on a **miss** only, which is what makes it a riposte rather than a
         * free second attack. Whether it was close enough to answer is the caller’s
         * question, not this one’s: `resolveAttack` has two characters and no idea
         * where either of them is standing, and a creature cannot riposte an arrow.
         */
        return {
            hit: false,
            check,
            damage: 0,
            rawDamage: 0,
            armorAbsorbed: 0,
            hideAbsorbed: 0,
            drained: 0,
            riposte: theirs.ripostes,
            defenderHealthBefore: healthBefore,
            defenderHealthAfter: healthBefore,
            defenderDowned: false,
            flanked,
            weaponName: weapon?.name ?? 'Unarmed',
            description: `${attacker.name} misses ${defender.name}`
        };
    }

    const notation = attackDamageOf(attacker, items);
    const base = rollDamage(notation, rollFn, 1);
    // A decisive hit hurts more: every full 10 points of margin adds 1 damage.
    const marginBonus = Math.floor(Math.max(0, check.margin) / COMBAT.MARGIN_PER_BONUS_DAMAGE);
    // Essences bound into the weapon by crafting. Flat, because dice notation cannot
    // express "+2" without changing what the weapon fundamentally is.
    const boundBonus = Math.max(0, weapon?.damageBonus ?? 0);

    /*
     * And whatever is in the quiver, if it fits what is in the hand.
     *
     * The whole of the ammunition slot, in one line and one condition. Broadheads do nothing
     * for a crossbow and nothing whatever for a sword — `ammunitionFor` returns `null` for
     * both — so the decision the slot poses is *which weapon was I planning to use*, rather
     * than a flat upgrade for carrying one.
     *
     * Added alongside a bound essence rather than instead of it. A silvered arrow out of an
     * enchanted bow should be worth both; they are two different things somebody paid for.
     */
    const shot = ammunitionFor(attacker, items);
    const ammunitionBonus = shot?.damage ?? 0;

    /*
     * And whatever the run at you was worth.
     *
     * Two cells is the threshold: one step is closing, two is a charge. Flat rather than
     * scaled by distance, because a creature that got better the further it ran would
     * reward standing at the far end of a room, and the interesting decision is the
     * opposite one — **close with it before it closes with you**.
     */
    const charged = movedCells >= CHARGE_CELLS ? mine.charges : 0;

    /*
     * And what the blade is made of, if it was made of anything.
     *
     * An elemental essence bound in the forge sets `weapon.element`, and this is the one
     * line that makes it mean something: the swing runs through the same
     * `elementMultiplier` a spell does. A brand of cinders burns a walking tree and does
     * rather less to a salamander — which is the trade that makes choosing an element
     * a decision rather than a free upgrade.
     *
     * Applied to the **roll** rather than after armour, so resistance and armour stack
     * the way they do for an aimed spell: fewer points arriving, then armour off what
     * arrives.
     */
    /*
     * The weapon's own element first, then the quiver's.
     *
     * The weapon wins where both have one, and that is the honest reading rather than a
     * tie-break: an essence is bound into the steel in a forge and an arrow is something
     * riding on it, so a brand of cinders shooting frost arrows is still a brand of
     * cinders. It also keeps the arithmetic to one multiplier — two elements on one blow
     * would have to decide how they combine, and nothing else in the game answers that.
     */
    const element = weapon?.element ?? shot?.element;

    const elemental = element
        ? elementMultiplier(defender, element as Element, items)
        : 1;

    const cramped = isBow(weapon) && (distance ?? MELEE_REACH) <= MELEE_REACH;

    const rawDamage = Math.max(
        1,
        Math.round((base + marginBonus + boundBonus + ammunitionBonus + charged) * elemental
            * force * (glances ? glancing : 1) * (cramped ? BOW_UP_CLOSE : 1))
    );

    /*
     * Armour first, then hide.
     *
     * Reported apart because they are different things to a player holding a sword: more
     * armour is something you can buy off a target, and a hide is something you have to
     * out-damage. Both stop at the **same** floor — `damageFloor`, computed once from the
     * roll — so hide cannot push a blow below what armour alone would have left, and a
     * thick-skinned creature in plate is still hurt by a greatsword more than by a
     * dagger. Without the shared floor the two reductions would compound into exactly
     * the spec-check wall the charter forbids.
     */
    const floor = damageFloor(rawDamage);
    const afterArmour = Math.max(floor, rawDamage - armorBonus);
    const mitigated = Math.max(floor, afterArmour - theirs.toughness);
    const armorAbsorbed = rawDamage - afterArmour;
    const hideAbsorbed = afterArmour - mitigated;

    const healthAfter = Math.max(0, healthBefore - mitigated);
    defender.currentHealth = healthAfter;

    /*
     * What it takes out of you goes into it.
     *
     * `Warmth Drain`, `Blood Drain`, `Consume Life`. Off the damage that actually landed,
     * not the roll, so armour helps twice over — which is the right shape: the thing you
     * do about a creature that feeds on you is stop it feeding.
     */
    const drained = mine.drains > 0
        ? Math.min(
            Math.floor(mitigated * mine.drains),
            Math.max(0, attacker.maxHealth - attacker.currentHealth)
        )
        : 0;

    if (drained > 0) attacker.currentHealth += drained;

    /*
     * And what the blow leaves behind.
     *
     * On a **decisive** hit only — see `DECISIVE_MARGIN`, which is measured rather than
     * chosen. Every landed bite envenoming its target would put six rounds of poison on
     * the board for the price of one swing, and a second save would be two defences
     * against one attack when the opposed check already was the defence. Reading the
     * margin makes it occasional without rolling anything new.
     *
     * Not on the blow that downs them: a condition on somebody already at zero is
     * bookkeeping nobody will ever see, and `reviveCharacter` clears conditions anyway.
     */
    let afflicted: string | undefined;

    if (mine.afflicts && check.margin >= COMBAT.DECISIVE_MARGIN && healthAfter > 0) {
        const definition = conditionById(mine.afflicts);
        if (definition) {
            const landed = applyCondition(defender, {
                id: definition.id,
                name: definition.name,
                rounds: definition.maxRounds
            });
            if (landed.applied) afflicted = definition.name;
        }
    }

    return {
        hit: true,
        check,
        damage: mitigated,
        rawDamage,
        armorAbsorbed,
        hideAbsorbed,
        drained,
        afflicted,
        defenderHealthBefore: healthBefore,
        defenderHealthAfter: healthAfter,
        defenderDowned: healthAfter <= 0,
        flanked,
        weaponName: weapon?.name ?? 'Unarmed',
        description: `${attacker.name} ${glances ? 'grazes' : 'hits'} ${defender.name} for ${mitigated} damage${cramped ? ', too near for the bow' : ''}`
    };
};

/** A character at 0 HP is down but not dead — never removed (charter: soft setbacks). */
export const isDowned = (character: Character): boolean => character.currentHealth <= 0;

/**
 * Revive a downed character to a minimum footing.
 * Used by rest, healing, and the Slice 5 capture outcome.
 */
export const reviveCharacter = (character: Character, toHealth = 1): Character => {
    /*
     * Whatever put them down goes with them.
     *
     * Standing up still burning would mean being downed a second time before acting once,
     * which is a death spiral assembled out of two reasonable parts.
     */
    clearConditions(character);
    // Clamp into [1, maxHealth]: a revive must actually stand the character up, but must
    // not overheal them. maxHealth is floored at 1 so a character with a degenerate
    // maxHealth of 0 still comes back conscious rather than instantly downed again.
    const ceiling = Math.max(1, character.maxHealth);
    character.currentHealth = Math.min(Math.max(1, toHealth), ceiling);
    return character;
};
