/**
 * Working a node: who does it, how likely it is to go well, and what comes of it.
 *
 * ## The best of the party does it
 *
 * The rule the camp already follows (`CampPanel`, `bestAt`): nobody would send the second-best
 * miner at a seam, so there is no choosing. Here *best* is the best **chance** rather than the
 * highest skill level, because the pick on somebody's belt counts — a fighter with a pickaxe
 * may well out-mine the scholar with two levels of Mining and bare hands.
 *
 * ## Success and failure both use a harvest
 *
 * Asked for in so many words: a node gives three harvests, and a failure spends one. A
 * success brings back one thing from the node's list, or two on a roll well clear of what was
 * needed. Either way the skill used may rise, more slowly on a failure.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { SKILLS } from '../../character-builder/types/Skills';
import {
    performDifficultyCheck, createEnhancedCharacterParticipant, describeRoll, CHECK_STEP
} from '../../character-builder/utils/SkillCheckSystem';
import { addToInventory } from '../../character-builder/utils/EquipmentManager';
import { gatheringToolBonus } from '../../items/utils/GatheringTools';
import { toolBonusFor } from '../../items/utils/Tools';
import { NodeKind } from '../data/Nodes';
import { ResourceNode } from './Nodes';

/** A roll this far past what was needed brings back two. Four points, twenty on the die. */
export const DOUBLE_MARGIN = 4 * CHECK_STEP;

const toolOf = (who: Character, items: Item[]): Item | undefined =>
    items.find(item => item.id === who.equipment?.gathering);

/*
 * The gathering slot's tool, and the belt's as well when it helps the same skill — an animal
 * call on the belt and a hunting knife in the gathering slot are two things in two hands.
 */
const participantFor = (who: Character, kind: NodeKind, items: Item[]) =>
    createEnhancedCharacterParticipant(
        who, SKILLS[kind.skill].attribute, kind.skill,
        gatheringToolBonus(toolOf(who, items), kind.skill)
            + toolBonusFor(items.find(item => item.id === who.equipment?.utility), kind.skill),
        0, items);

/** The same participant, for a roll made somewhere else — clearing a base's ground uses it. */
export const gatheringParticipant = participantFor;

/** Everything they bring: the attribute, the skill, the tool, less what their load costs. */
export const gatheringBonus = (who: Character, kind: NodeKind, items: Item[]): number => {
    const participant = participantFor(who, kind, items);
    return participant.attribute
        + (participant.skillLevel ?? 0)
        + (participant.equipmentBonus ?? 0)
        + (participant.untrainedPenalty ?? 0)
        + (participant.weightPenalty ?? 0);
};

/** The chance of a harvest going well, 0 to 1 — the d100 arithmetic of `rollAgainst`, counted. */
export const gatherChance = (who: Character, kind: NodeKind, items: Item[]): number => {
    const added = Math.round(gatheringBonus(who, kind, items) * CHECK_STEP);
    const needed = Math.round(kind.difficulty * CHECK_STEP);
    return Math.max(0, Math.min(100, 101 - Math.max(1, needed - added))) / 100;
};

/** Who should do it: whoever standing has the best chance. */
export const bestGatherer = (party: Character[], kind: NodeKind, items: Item[]): Character | null => {
    const standing = party.filter(one => one.currentHealth > 0);
    if (standing.length === 0) return null;
    return standing.reduce((best, one) =>
        gatherChance(one, kind, items) > gatherChance(best, kind, items) ? one : best);
};

/** One of the node's yields, by weight. */
export const drawYield = (kind: NodeKind, roll: () => number): string => {
    const total = kind.yields.reduce((sum, one) => sum + one.weight, 0);
    let pick = roll() * total;
    return (kind.yields.find(one => (pick -= one.weight) < 0) ?? kind.yields[kind.yields.length - 1]).item;
};

export interface Harvest {
    /** The gatherer afterwards: their skill, and on success their pack. A copy. */
    who: Character;
    succeeded: boolean;
    item?: Item;
    quantity: number;
    entry: string;
    progress: string[];
}

/** Work the node once. Pure of everything passed in: the gatherer comes back as a copy. */
export const harvest = (options: {
    who: Character;
    node: ResourceNode;
    items: Item[];
    roll?: () => number;
}): Harvest => {
    const { node, items, roll = Math.random } = options;
    const kind = node.kind;

    const who: Character = {
        ...options.who,
        skills: Object.fromEntries(
            Object.entries(options.who.skills ?? {}).map(([id, skill]) => [id, { ...skill }]))
    };

    const check = performDifficultyCheck({
        checker: participantFor(who, kind, items),
        difficulty: kind.difficulty,
        description: `${kind.verb} the ${kind.name}`,
        character: who,
        rollFn: roll
    });

    const skill = SKILLS[kind.skill].name;
    const arithmetic = describeRoll(check.rolled);
    /*
     * Only a level gained is worth a line. The progression's other message —
     * *"Gathering didn't level up (50.0% chance, rolled 82.0)"* — is a debugging readout, and the
     * skill attempts on a map stopped showing it for that reason (`usePlaySession`).
     */
    const progress = check.skillProgression?.skillUsed?.leveledUp
        ? check.skillProgression.progressionMessages ?? []
        : [];

    if (!check.success) {
        return {
            who, succeeded: false, quantity: 0, progress,
            entry: `${who.name} tries the ${kind.name} and comes away with nothing (${skill}, ${arithmetic}).`
        };
    }

    const name = drawYield(kind, roll);
    const item = items.find(one => one.name === name);
    const quantity = check.rolled.margin >= DOUBLE_MARGIN ? 2 : 1;

    if (!item) {
        return {
            who, succeeded: true, quantity: 0, progress,
            entry: `${who.name} works the ${kind.name}, but there is no ${name} to be had.`
        };
    }

    return {
        who: addToInventory(who, item.id, quantity),
        succeeded: true,
        item,
        quantity,
        progress,
        entry: `${who.name} takes ${quantity > 1 ? `${quantity} × ` : ''}${item.name} from the ${kind.name}`
            + ` (${skill}, ${arithmetic}).`
    };
};
