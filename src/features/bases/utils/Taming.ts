/**
 * Taming — the plan's *Farming & animals*: the overland's Cattle, Sheep, Hens and Pigs nodes are
 * the wild animals, and a party standing on one can try to tame it.
 *
 * A taming is up to three attempts, and needs two to succeed: it stops as soon as that is
 * settled, two either way. Each attempt is an Animal Handling check by whoever standing has the
 * best chance (`tameChance`), against the animal's difficulty (`Animals.tameDifficulty`). On a
 * success the animal joins the party (`Party.animals`), to be penned at a base. Either way the
 * node is gone from the overland for good (`World.removedNodes`): the animal is tame, or it has
 * run off. Horses and mules are never wild here: they are bought.
 *
 * Pure of everything passed in: members come back as copies.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { SKILLS } from '../../character-builder/types/Skills';
import { performDifficultyCheck, describeRoll } from '../../character-builder/utils/SkillCheckSystem';
import { NodeKind } from '../../gathering/data/Nodes';
import { gatherChance, gatheringParticipant } from '../../gathering/utils/Harvest';
import { ResourceNode } from '../../gathering/utils/Nodes';
import { ANIMALS, Animal, AnimalKind, isAnimalKind } from '../data/Animals';

/** Attempts a taming may take, and the successes (or failures) that settle it. */
export const TAME_ATTEMPTS = 3;
export const TAME_NEEDED = 2;

/** The animal a node is, if it is one that can be tamed. */
export const tameableKind = (node: ResourceNode | null | undefined): AnimalKind | null =>
    node && isAnimalKind(node.kind.id) ? node.kind.id : null;

/* The check as a harvest's, with Animal Handling for the skill: the same arithmetic, tools and all. */
const asCheck = (kind: AnimalKind): NodeKind => ({
    id: `tame_${kind}`, name: ANIMALS[kind].name, skill: 'animal_handling' as never, verb: 'Tame',
    biomes: [], commonness: 0, difficulty: ANIMALS[kind].tameDifficulty, yields: []
});

/** One member's chance of one attempt going well, 0 to 1. */
export const tameChance = (who: Character, kind: AnimalKind, items: Item[]): number => gatherChance(who, asCheck(kind), items);

/** Who should try: whoever standing has the best chance. */
export const bestTamer = (party: Character[], kind: AnimalKind, items: Item[]): Character | null => {
    const standing = party.filter(one => one.currentHealth > 0);
    if (standing.length === 0) return null;
    return standing.reduce((best, one) => (tameChance(one, kind, items) > tameChance(best, kind, items) ? one : best));
};

export interface Taming {
    /** Whether the animal is tame, and joins the party. */
    tamed: boolean;
    /** The animal, if it is. */
    animal: Animal | null;
    /** Members as they are after it: their skill may have risen. Copies. */
    members: Character[];
    /** What was said, attempt by attempt, and the end of it. */
    lines: string[];
}

/** Try to tame the animal a node is (see the header). */
export const tame = (options: { node: ResourceNode; members: Character[]; items: Item[]; day: number; id: string; roll?: () => number }): Taming => {
    const { node, items, day, id, roll = Math.random } = options;
    const kind = tameableKind(node);
    if (!kind) return { tamed: false, animal: null, members: options.members, lines: ['There is nothing here to tame.'] };
    let members = options.members.map(one => ({
        ...one, skills: Object.fromEntries(Object.entries(one.skills ?? {}).map(([skill, value]) => [skill, { ...value }]))
    }));
    const lines: string[] = [];
    let won = 0;
    let lost = 0;
    for (let attempt = 0; attempt < TAME_ATTEMPTS && won < TAME_NEEDED && lost < TAME_NEEDED; attempt++) {
        const who = bestTamer(members, kind, items);
        if (!who) break;
        const check = performDifficultyCheck({
            checker: gatheringParticipant(who, asCheck(kind), items),
            difficulty: ANIMALS[kind].tameDifficulty,
            description: `Tame the ${ANIMALS[kind].name}`,
            character: who,
            rollFn: roll
        });
        if (check.success) won += 1; else lost += 1;
        lines.push(`${who.name} ${check.success ? 'gentles' : 'spooks'} the ${ANIMALS[kind].name.toLowerCase()} (${SKILLS.animal_handling.name}, ${describeRoll(check.rolled)}).`);
        members = members.map(one => (one.id === who.id ? who : one));
        if (check.skillProgression?.skillUsed?.leveledUp) lines.push(...(check.skillProgression.progressionMessages ?? []));
    }
    const tamed = won >= TAME_NEEDED;
    const def = ANIMALS[kind];
    lines.push(tamed
        ? `Tamed: ${def.one} follows the party now. Pen it at a base with room for it.`
        : `The ${def.name.toLowerCase()} run${def.name.endsWith('s') ? '' : 's'} off, and ${def.name.endsWith('s') ? 'are' : 'is'} gone.`);
    return { tamed, animal: tamed ? { id, kind, since: day } : null, members, lines };
};
