/**
 * Trying a skill on somebody, away from a map.
 *
 * ## Why this exists beside `usePlaySession`
 *
 * The tactical map already resolves a skill use: it rolls, it says the arithmetic out loud,
 * and it applies whichever of the seven outcome words the table named. All of that is
 * entangled with a `MapInstance` — markers to spend, circuits to work, cells to reveal —
 * because six of the seven outcomes are about a floor.
 *
 * The seventh and the one beside it are not. **Mending** somebody and **lifting** what is on
 * them are done to a person, and a person is as present at a roadside camp as in a corridor.
 * The overworld has no map at all, so those two had nowhere to happen: a party could walk for
 * a week with a broken arm past a companion who is a trained physician, and the only cure in
 * the game was paying an innkeeper.
 *
 * So this is the map-free half, extracted rather than copied. It is a pure function over a
 * character and a use — no session, no storage, no renderer — which is what makes it
 * testable and what stops the two paths drifting into two different games.
 *
 * ## What it deliberately cannot do
 *
 * Anything that needs a floor. `applies` on every map-bound use asks for `context.map` and
 * gets nothing here, so the offers come back empty rather than wrong — the type system and
 * the table agree on the answer without this module knowing which uses are which.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { SKILLS } from '../../character-builder/types/Skills';
import { activeInjuries, healInjuries } from '../../character-builder/utils/Injuries';
import { cleanse } from '../../magic/utils/Conditions';
import { modifiersFor, Surroundings } from '../../character-builder/utils/Circumstance';
import { toolBonusFor } from '../../items/utils/Tools';
import { socialWornBy } from '../../items/utils/SocialItems';
import { parseDiceNotation, rollDice } from './Dice';
import { SkillUse, SkillTarget, Offered, usesAgainst } from './SkillUses';
import {
    performDifficultyCheck,
    createEnhancedCharacterParticipant,
    CHECK_STEP,
    describeRoll
} from '../../character-builder/utils/SkillCheckSystem';

/** One person, as a target, with no map under them. */
const asTarget = (who: Character): SkillTarget => ({
    kind: 'creature',
    at: { x: 0, y: 0 },
    /*
     * A position of nowhere, and nothing reads it. Every use that cares where a thing is
     * asks for the map first and is therefore already out of the running by the time this
     * is built — which is why a nonsense coordinate is safe rather than a bug waiting.
     */
    entity: {
        id: `camp_${who.id}`,
        characterId: who.id,
        position: { x: 0, y: 0 },
        roomInstanceId: '',
        faction: 'party'
    },
    who
});

/**
 * What one companion can do for another, right now, with no map to do it on.
 *
 * `friendly: true` because this is the party looking after itself; there is nobody else at a
 * camp to try anything on.
 */
export const campOffers = (actor: Character, who: Character): Offered[] =>
    usesAgainst(asTarget(who), { actor, from: { x: 0, y: 0 }, friendly: true });

export interface CampAttempt {
    won: boolean;
    /** What happened, in the order it should be read. */
    lines: string[];
    /** The character the attempt was made on. Mutated, like the rest of this feature. */
    who: Character;
}

/**
 * What is true around a check made at a camp.
 *
 * Almost nothing, and that is honest rather than lazy: there is no dark to work in, nobody
 * swinging, and no burning ground — the party has stopped. What *does* apply is what the
 * character carries and what else they know, which is the same pair the member sheet shows,
 * and for the same reason: both are still true tomorrow.
 */
const atCamp = (actor: Character, skillId: string, items: Item[]): Surroundings => {
    const worn = items.find(item => item.id === actor.equipment?.utility);
    const by = worn ? toolBonusFor(worn, skillId) : 0;

    const social = socialWornBy(actor, skillId, items);

    return {
        ...(by !== 0 && worn ? { tool: { name: worn.name, by } } : {}),
        ...(social ? { social } : {})
    };
};

/**
 * Try it, and say what happened.
 *
 * **Mutates** the target, like everything else in this feature, and leaves saving them to the
 * caller — the same division `teach` and `scribe` keep.
 */
export const attemptAtCamp = (options: {
    use: SkillUse;
    skillId: string;
    actor: Character;
    who: Character;
    items: Item[];
}): CampAttempt => {
    const { use, skillId, actor, who, items } = options;

    const skill = SKILLS[skillId];
    const target = asTarget(who);
    const context = { actor, from: { x: 0, y: 0 }, friendly: true };

    if (!skill || !use.applies(target, context)) {
        return { won: false, lines: ['There is nothing to do for them.'], who };
    }

    const around = atCamp(actor, skillId, items);
    const modifiers = modifiersFor({ character: actor, skillId, around });

    const check = performDifficultyCheck({
        checker: createEnhancedCharacterParticipant(
            actor, skill.attribute, skillId, 0, modifiers.total, items),
        difficulty: use.difficulty(target, context),
        description: use.name,
        character: actor
    });

    /*
     * The arithmetic out loud, exactly as the tactical path says it. A modifier the player
     * cannot see is indistinguishable from the dice being unkind.
     */
    const said = modifiers.reasons.length > 0
        ? ` (${modifiers.reasons.map(one =>
            `${one.because} ${one.by > 0 ? '+' : '−'}${Math.abs(one.by) * CHECK_STEP}`).join(', ')})`
        : '';

    const lines = [
        `${actor.name} tries ${skill.name} on ${who.name}`
        + ` — ${describeRoll(check.rolled)}${said}.`,
        /* Only when it rose. See the note on the same filter in `usePlaySession`. */
        ...(check.skillProgression?.skillUsed?.leveledUp
            ? check.skillProgression.progressionMessages ?? []
            : [])
    ];

    if (!check.success) {
        return { won: false, lines: [...lines, use.lost], who };
    }

    lines.push(use.won);

    if (use.outcome.kind === 'mend') lines.push(mendWith(who, use.outcome));

    if (use.outcome.kind === 'cleanse') {
        const lifted = cleanse(who, use.outcome.only);

        lines.push(lifted.length > 0
            ? `${who.name} is clear of ${lifted.join(', ')}.`
            : `${who.name} had nothing on them after all.`);
    }

    return { won: true, lines, who };
};

/**
 * The best of the party at a given skill, who is the one who should try it.
 *
 * The same rule `groupAttempt` uses on a map and for the same charter reason: a party's
 * worst member must never be the reason something fails, which is what *everybody rolls*
 * would make them.
 *
 * Nobody may treat themselves into good health — somebody else holds the needle — but
 * everything else a camp offers may be done alone, so the exclusion is only applied where
 * there is somebody else to apply it.
 */
export const bestAt = (
    party: Character[],
    skillId: string,
    notThem?: Character
): Character | null => {
    const others = party.filter(one => one.id !== notThem?.id && one.currentHealth > 0);
    const field = others.length > 0 ? others : party.filter(one => one.currentHealth > 0);

    if (field.length === 0) return null;

    return field.reduce((best, one) =>
        (one.skills?.[skillId]?.level ?? 0) > (best.skills?.[skillId]?.level ?? 0) ? one : best);
};

/**
 * What a successful tend does, said in full: health back, injuries set by name, and a poison
 * or a bleed drawn out.
 *
 * Both places a tend is resolved — on a map (`usePlaySession.attemptSkill`) and at camp
 * (`attemptAtCamp` above) — come through here, so they cannot disagree about what Medicine
 * does. The line used to end *"and 1 hurt(s) close"*, which in the 2026-10-07 playtest read as
 * the poison closing; the poison stayed, and three steps later the character was down. Now it
 * names the injury and the condition, so a player can tell the two apart.
 *
 * Mutates `who`, as the rest of the attempt does.
 */
export const mendWith = (
    who: Character,
    outcome: { dice: string; eases?: string[] }
): string => {
    /*
     * Once until they rest — see `Character.tendedSinceRest`. Somebody lying on the floor is
     * always worth tending, because getting them up is not the same as healing them.
     */
    const lay = who.currentHealth <= 0;
    const fresh = !who.tendedSinceRest || lay;

    let healed = 0;
    let set: string[] = [];
    if (fresh) {
        const dice = parseDiceNotation(outcome.dice);
        healed = dice ? rollDice(dice) : 0;
        who.currentHealth = Math.min(who.maxHealth, who.currentHealth + healed);

        set = activeInjuries(who).map(injury => injury.name);
        if (set.length > 0) healInjuries(who);
        who.tendedSinceRest = true;
    }

    /* Whoever is got up leaves all of it behind: burning on, they would lie there again at once. */
    const drawn = lay ? cleanse(who) : outcome.eases && outcome.eases.length > 0 ? cleanse(who, outcome.eases) : [];

    return [
        fresh
            ? `${who.name} takes back ${healed}`
            : `${who.name}'s wounds are already dressed; the rest wants sleep`,
        set.length > 0 ? `${set.join(' and ')} set` : null,
        drawn.length > 0 ? `no longer ${drawn.join(' or ')}` : null
    ].filter(Boolean).join('; ') + '.';
};
